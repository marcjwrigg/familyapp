package com.familyapp

import android.content.ContentUris
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

class PhotoBackupWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    companion object {
        private const val PREFS_NAME = "family_app_prefs"
        private const val KEY_USER_ID = "user_id"
        private const val KEY_LAST_SYNC = "last_sync_timestamp"
        private const val KEY_TOTAL_UPLOADED = "total_uploaded"
        private const val KEY_LAST_ERROR = "last_error"

        private const val SUPABASE_URL = "https://mkshqpkhyslmtroktetg.supabase.co"
        private const val SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rc2hxcGtoeXNsbXRyb2t0ZXRnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzExMDA0ODQsImV4cCI6MjA4NjY3NjQ4NH0.LJVcPLM4AJQs_e83rllh2rrBF8UWc7AMxN-0oEqC610"
        private const val SUPABASE_BUCKET = "backups"
        private const val COMPRESSION_QUALITY = 70
        private const val MAX_DIMENSION = 2048
        private const val BATCH_SIZE = 100
    }

    private val prefs by lazy {
        applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    private val httpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(120, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()
    }

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val userId = prefs.getString(KEY_USER_ID, null)

        if (userId.isNullOrBlank()) {
            saveError("User ID not set")
            return@withContext Result.failure()
        }

        val backupEnabled = prefs.getBoolean("backup_enabled", false)
        if (!backupEnabled) {
            return@withContext Result.success()
        }

        try {
            val lastSyncMs = prefs.getLong(KEY_LAST_SYNC, 0L)
            val photos = queryNewPhotos(lastSyncMs)

            if (photos.isEmpty()) {
                return@withContext Result.success()
            }

            var successCount = 0
            var latestTimestamp = lastSyncMs
            var lastFailureMessage: String? = null

            for (photo in photos) {
                if (isStopped) break

                try {
                    val compressedData = loadAndCompress(photo.uri) ?: continue

                    val remotePath = buildRemotePath(userId, photo.dateAdded, photo.displayName)
                    val uploaded = uploadToSupabase(compressedData, remotePath)

                    if (uploaded) {
                        successCount++
                        if (photo.dateAdded > latestTimestamp) {
                            latestTimestamp = photo.dateAdded
                        }
                    } else {
                        lastFailureMessage = "Upload failed for ${photo.displayName}"
                    }
                } catch (e: Exception) {
                    lastFailureMessage = e.message
                }
            }

            if (latestTimestamp > lastSyncMs) {
                prefs.edit().putLong(KEY_LAST_SYNC, latestTimestamp).apply()
            }

            val totalUploaded = prefs.getInt(KEY_TOTAL_UPLOADED, 0) + successCount
            prefs.edit().putInt(KEY_TOTAL_UPLOADED, totalUploaded).apply()

            if (lastFailureMessage != null) {
                saveError(lastFailureMessage!!)
            } else {
                prefs.edit().remove(KEY_LAST_ERROR).apply()
            }

            if (successCount == 0 && photos.isNotEmpty()) {
                return@withContext Result.retry()
            }

            return@withContext Result.success()
        } catch (e: Exception) {
            saveError(e.message ?: "Unknown error")
            return@withContext Result.retry()
        }
    }

    // MARK: - Query Photos

    private data class PhotoInfo(
        val uri: Uri,
        val displayName: String,
        val dateAdded: Long
    )

    private fun queryNewPhotos(sinceTimestampMs: Long): List<PhotoInfo> {
        val photos = mutableListOf<PhotoInfo>()
        val sinceSeconds = sinceTimestampMs / 1000

        val collection = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        } else {
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        }

        val projection = arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.DATE_ADDED
        )

        val selection = "${MediaStore.Images.Media.DATE_ADDED} > ?"
        val selectionArgs = arrayOf(sinceSeconds.toString())
        val sortOrder = "${MediaStore.Images.Media.DATE_ADDED} ASC"

        applicationContext.contentResolver.query(
            collection,
            projection,
            selection,
            selectionArgs,
            sortOrder
        )?.use { cursor ->
            val idColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
            val nameColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)
            val dateColumn = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_ADDED)

            var count = 0
            while (cursor.moveToNext() && count < BATCH_SIZE) {
                val id = cursor.getLong(idColumn)
                val name = cursor.getString(nameColumn) ?: "photo_$id.jpg"
                val dateAdded = cursor.getLong(dateColumn) * 1000

                val contentUri = ContentUris.withAppendedId(collection, id)
                photos.add(PhotoInfo(contentUri, name, dateAdded))
                count++
            }
        }

        return photos
    }

    // MARK: - Image Compression

    private fun loadAndCompress(uri: Uri): ByteArray? {
        return try {
            val inputStream = applicationContext.contentResolver.openInputStream(uri)
                ?: return null

            val options = BitmapFactory.Options().apply {
                inJustDecodeBounds = true
            }
            val boundStream = applicationContext.contentResolver.openInputStream(uri)
                ?: return null
            BitmapFactory.decodeStream(boundStream, null, options)
            boundStream.close()

            val originalWidth = options.outWidth
            val originalHeight = options.outHeight

            options.inJustDecodeBounds = false
            options.inSampleSize = calculateSampleSize(originalWidth, originalHeight)

            val bitmap = BitmapFactory.decodeStream(inputStream, null, options)
            inputStream.close()

            if (bitmap == null) return null

            val scaledBitmap = scaleBitmap(bitmap)

            val outputStream = ByteArrayOutputStream()
            scaledBitmap.compress(Bitmap.CompressFormat.JPEG, COMPRESSION_QUALITY, outputStream)

            if (scaledBitmap !== bitmap) {
                scaledBitmap.recycle()
            }
            bitmap.recycle()

            outputStream.toByteArray()
        } catch (e: Exception) {
            null
        }
    }

    private fun calculateSampleSize(width: Int, height: Int): Int {
        var sampleSize = 1
        var w = width
        var h = height

        while (w > MAX_DIMENSION * 2 || h > MAX_DIMENSION * 2) {
            sampleSize *= 2
            w /= 2
            h /= 2
        }

        return sampleSize
    }

    private fun scaleBitmap(bitmap: Bitmap): Bitmap {
        val width = bitmap.width
        val height = bitmap.height

        if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) {
            return bitmap
        }

        val ratio = minOf(
            MAX_DIMENSION.toFloat() / width,
            MAX_DIMENSION.toFloat() / height
        )
        val newWidth = (width * ratio).toInt()
        val newHeight = (height * ratio).toInt()

        return Bitmap.createScaledBitmap(bitmap, newWidth, newHeight, true)
    }

    // MARK: - Supabase Upload

    private fun uploadToSupabase(data: ByteArray, remotePath: String): Boolean {
        val url = "$SUPABASE_URL/storage/v1/object/$SUPABASE_BUCKET/$remotePath"

        val requestBody = data.toRequestBody("image/jpeg".toMediaType())

        val request = Request.Builder()
            .url(url)
            .post(requestBody)
            .addHeader("apikey", SUPABASE_ANON_KEY)
            .addHeader("Authorization", "Bearer $SUPABASE_ANON_KEY")
            .addHeader("Content-Type", "image/jpeg")
            .addHeader("Accept", "application/json")
            .build()

        return try {
            httpClient.newCall(request).execute().use { response ->
                if (response.isSuccessful) {
                    true
                } else {
                    saveError("Upload failed: HTTP ${response.code}")
                    false
                }
            }
        } catch (e: Exception) {
            saveError("Network error: ${e.message}")
            false
        }
    }

    // MARK: - Helpers

    private fun buildRemotePath(userId: String, dateAddedMs: Long, displayName: String): String {
        val date = Date(dateAddedMs)
        val monthFormat = SimpleDateFormat("yyyy-MM", Locale.US)
        val timestampFormat = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US)

        val monthFolder = monthFormat.format(date)
        val timestamp = timestampFormat.format(date)

        val safeName = displayName
            .replace(Regex("[^a-zA-Z0-9._-]"), "_")
            .let { name ->
                if (name.lowercase().endsWith(".jpg") || name.lowercase().endsWith(".jpeg")) {
                    name
                } else {
                    "${name}.jpg"
                }
            }

        return "$userId/$monthFolder/${timestamp}_$safeName"
    }

    private fun saveError(message: String) {
        prefs.edit().putString(KEY_LAST_ERROR, message).apply()
    }
}
