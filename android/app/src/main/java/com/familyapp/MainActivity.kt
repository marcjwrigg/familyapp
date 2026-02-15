package com.familyapp

import android.Manifest
import android.app.Activity
import android.app.DownloadManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity() {

    companion object {

        private const val PWA_URL = "https://familyapp-psi.vercel.app"
        private const val PHOTO_BACKUP_WORK_NAME = "photo_backup_periodic"
        private const val PREFS_NAME = "family_app_prefs"
        private const val KEY_USER_ID = "user_id"
    }

    private lateinit var webView: WebView
    private lateinit var swipeRefreshLayout: SwipeRefreshLayout

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    // Activity result launcher for file chooser
    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val data = result.data
            val results = when {
                data?.clipData != null -> {
                    val count = data.clipData!!.itemCount
                    Array(count) { i -> data.clipData!!.getItemAt(i).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> null
            }
            fileUploadCallback?.onReceiveValue(results)
        } else {
            fileUploadCallback?.onReceiveValue(null)
        }
        fileUploadCallback = null
    }

    // Permission request launcher for photo access
    private val photoPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        if (hasFullPhotoAccess()) {
            schedulePhotoBackup()
        } else {
            Toast.makeText(this, "Full access required for syncing shared albums", Toast.LENGTH_LONG).show()
        }
    }

    // MARK: - Lifecycle

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Create the SwipeRefreshLayout programmatically
        swipeRefreshLayout = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(
                ContextCompat.getColor(this@MainActivity, android.R.color.holo_blue_bright)
            )
            setOnRefreshListener {

                webView.reload()
            }
        }

        // Create and configure WebView
        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        swipeRefreshLayout.addView(webView)
        setContentView(swipeRefreshLayout)

        configureWebView()
        webView.loadUrl(PWA_URL)
    }

    override fun onResume() {
        super.onResume()
        CookieManager.getInstance().flush()
    }

    @Deprecated("Use OnBackPressedCallback instead")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            @Suppress("DEPRECATION")
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    // MARK: - WebView Configuration

    private fun configureWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            loadWithOverviewMode = true
            useWideViewPort = true
            setSupportMultipleWindows(true)
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        // Enable cookies
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        // Add JavaScript interface
        webView.addJavascriptInterface(FamilyAppBridge(), "FamilyAppAndroid")

        // WebViewClient for navigation handling
        webView.webViewClient = object : WebViewClient() {

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url
                val host = url.host ?: return false

                // Allow internal navigation
                if (host.contains("familyapp-psi.vercel.app") || host == "localhost") {
                    return false
                }

                // Open external links in the system browser

                val intent = Intent(Intent.ACTION_VIEW, url)
                startActivity(intent)
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                swipeRefreshLayout.isRefreshing = false


                // Inject bridge availability notification
                view?.evaluateJavascript(
                    """
                    (function() {
                        window.dispatchEvent(new CustomEvent('nativeBridgeReady', {
                            detail: { platform: 'android' }
                        }));
                    })();
                    """.trimIndent(),
                    null
                )
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {

                    loadOfflineFallback(view)
                }
            }
        }

        // Handle downloads (triggered by <a download> clicks)
        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            try {
                val request = DownloadManager.Request(Uri.parse(url)).apply {
                    setMimeType(mimeType)
                    addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url))
                    addRequestHeader("User-Agent", userAgent)
                    setTitle(URLUtil.guessFileName(url, contentDisposition, mimeType))
                    setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    setDestinationInExternalPublicDir(
                        Environment.DIRECTORY_DOWNLOADS,
                        URLUtil.guessFileName(url, contentDisposition, mimeType)
                    )
                }
                val dm = getSystemService(DOWNLOAD_SERVICE) as DownloadManager
                dm.enqueue(request)
                Toast.makeText(this, "Downloading…", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                // Fallback: open in system browser
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            }
        }

        // WebChromeClient for file input handling
        webView.webChromeClient = object : WebChromeClient() {

            // Handle window.open() calls — open in system browser
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: android.os.Message?
            ): Boolean {
                // Extract the URL from the WebView hit test result
                val hitResult = view?.hitTestResult
                val url = hitResult?.extra
                if (url != null) {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } else {
                    // Create a temporary WebView to capture the URL
                    val tempWebView = WebView(view!!.context)
                    tempWebView.webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView,
                            request: WebResourceRequest
                        ): Boolean {
                            startActivity(Intent(Intent.ACTION_VIEW, request.url))
                            tempWebView.destroy()
                            return true
                        }
                    }
                    val transport = resultMsg?.obj as? android.webkit.WebView.WebViewTransport
                    transport?.webView = tempWebView
                    resultMsg?.sendToTarget()
                }
                return true
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                // Cancel any existing callback
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback

                val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "image/*"
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                }

                try {
                    fileChooserLauncher.launch(intent)
                } catch (e: Exception) {

                    fileUploadCallback?.onReceiveValue(null)
                    fileUploadCallback = null
                    return false
                }

                return true
            }
        }
    }

    // MARK: - JavaScript Interface

    inner class FamilyAppBridge {

        @JavascriptInterface
        fun setUserId(userId: String) {
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putString(KEY_USER_ID, userId)
                .apply()
        }

        @JavascriptInterface
        fun enablePhotoBackup() {

            runOnUiThread {
                requestPhotoPermissionsAndStart()
            }
        }

        @JavascriptInterface
        fun disablePhotoBackup() {

            WorkManager.getInstance(this@MainActivity)
                .cancelUniqueWork(PHOTO_BACKUP_WORK_NAME)
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                .putBoolean("backup_enabled", false)
                .apply()
        }

        @JavascriptInterface
        fun getBackupStatus(): String {
            val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
            val enabled = prefs.getBoolean("backup_enabled", false)
            val lastSync = prefs.getLong("last_sync_timestamp", 0)
            val totalUploaded = prefs.getInt("total_uploaded", 0)
            val lastError = prefs.getString("last_error", "") ?: ""

            return """
                {
                    "enabled": $enabled,
                    "lastSync": $lastSync,
                    "totalUploaded": $totalUploaded,
                    "lastError": "$lastError"
                }
            """.trimIndent()
        }
    }

    // MARK: - Photo Backup

    private fun requestPhotoPermissionsAndStart() {
        val permissions = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            // On Android 14+, requesting both signals we need full access (not partial)
            arrayOf(
                Manifest.permission.READ_MEDIA_IMAGES,
                Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED
            )
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            arrayOf(Manifest.permission.READ_MEDIA_IMAGES)
        } else {
            arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
        }

        if (hasFullPhotoAccess()) {
            schedulePhotoBackup()
        } else {
            photoPermissionLauncher.launch(permissions)
        }
    }

    private fun hasFullPhotoAccess(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            // On Android 14+, partial access grants READ_MEDIA_VISUAL_USER_SELECTED
            // but not READ_MEDIA_IMAGES. We need full access.
            ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) ==
                PackageManager.PERMISSION_GRANTED
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES) ==
                PackageManager.PERMISSION_GRANTED
        } else {
            ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE) ==
                PackageManager.PERMISSION_GRANTED
        }
    }

    private fun schedulePhotoBackup() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.UNMETERED)
            .setRequiresBatteryNotLow(true)
            .build()

        val workRequest = PeriodicWorkRequestBuilder<PhotoBackupWorker>(
            15, TimeUnit.MINUTES
        )
            .setConstraints(constraints)
            .addTag("photo_backup")
            .build()

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            PHOTO_BACKUP_WORK_NAME,
            ExistingPeriodicWorkPolicy.UPDATE,
            workRequest
        )

        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
            .putBoolean("backup_enabled", true)
            .apply()


    }

    // MARK: - Offline Fallback

    private fun loadOfflineFallback(webView: WebView?) {
        val html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>
                    body {
                        font-family: 'Roboto', sans-serif;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        height: 100vh;
                        margin: 0;
                        background: #f5f5f5;
                        color: #333;
                    }
                    h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
                    p { color: #666; margin-bottom: 1.5rem; }
                    button {
                        padding: 12px 24px;
                        background: #6200EE;
                        color: white;
                        border: none;
                        border-radius: 8px;
                        font-size: 1rem;
                        cursor: pointer;
                    }
                </style>
            </head>
            <body>
                <h1>You're Offline</h1>
                <p>Check your connection and try again.</p>
                <button onclick="location.reload()">Retry</button>
            </body>
            </html>
        """.trimIndent()
        webView?.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }
}
