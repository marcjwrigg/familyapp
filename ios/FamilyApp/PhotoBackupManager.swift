import Foundation
import Photos
import BackgroundTasks
import UIKit
import os.log

// MARK: - PhotoBackupManager

final class PhotoBackupManager {
    static let shared = PhotoBackupManager()

    private let logger = Logger(subsystem: "com.familyapp", category: "PhotoBackup")
    private let backgroundTaskIdentifier = "com.familyapp.photobackup"
    private let defaults = UserDefaults.standard

    // UserDefaults keys
    private enum Keys {
        static let lastSyncTimestamp = "photoBackup_lastSyncTimestamp"
        static let authToken = "photoBackup_authToken"
        static let userId = "photoBackup_userId"
        static let isEnabled = "photoBackup_isEnabled"
        static let totalUploaded = "photoBackup_totalUploaded"
        static let lastError = "photoBackup_lastError"
    }

    // Supabase configuration
    private let supabaseURL = "https://your-project.supabase.co"
    private let supabaseBucket = "backups"
    private let maxConcurrentUploads = 3
    private let compressionQuality: CGFloat = 0.7
    private let maxDimension: CGFloat = 2048

    private var authToken: String? {
        get { defaults.string(forKey: Keys.authToken) }
        set { defaults.set(newValue, forKey: Keys.authToken) }
    }

    private var userId: String? {
        get { defaults.string(forKey: Keys.userId) }
        set { defaults.set(newValue, forKey: Keys.userId) }
    }

    private var lastSyncTimestamp: Date {
        get {
            let interval = defaults.double(forKey: Keys.lastSyncTimestamp)
            return interval > 0 ? Date(timeIntervalSince1970: interval) : Date.distantPast
        }
        set { defaults.set(newValue.timeIntervalSince1970, forKey: Keys.lastSyncTimestamp) }
    }

    private var isEnabled: Bool {
        get { defaults.bool(forKey: Keys.isEnabled) }
        set { defaults.set(newValue, forKey: Keys.isEnabled) }
    }

    private var totalUploaded: Int {
        get { defaults.integer(forKey: Keys.totalUploaded) }
        set { defaults.set(newValue, forKey: Keys.totalUploaded) }
    }

    private let uploadQueue = DispatchQueue(label: "com.familyapp.photobackup.upload", qos: .utility)
    private let uploadSemaphore: DispatchSemaphore

    private init() {
        uploadSemaphore = DispatchSemaphore(value: maxConcurrentUploads)
    }

    // MARK: - Public API

    /// Configure credentials received from the WebView JS bridge.
    func configure(authToken: String, userId: String) {
        self.authToken = authToken
        self.userId = userId
        logger.info("Configured with userId: \(userId, privacy: .private)")
    }

    /// Register the background task with the system. Call from application(_:didFinishLaunchingWithOptions:).
    func registerBackgroundTask() {
        BGTaskScheduler.shared.register(
            forTaskWithIdentifier: backgroundTaskIdentifier,
            using: nil
        ) { [weak self] task in
            guard let self = self else {
                task.setTaskCompleted(success: false)
                return
            }
            self.handleBackgroundTask(task as! BGProcessingTask)
        }
        logger.info("Background task registered: \(self.backgroundTaskIdentifier)")
    }

    /// Request photo library authorization and begin backup if granted.
    func requestAuthorizationAndStart() {
        PHPhotoLibrary.requestAuthorization(for: .readWrite) { [weak self] status in
            guard let self = self else { return }
            switch status {
            case .authorized, .limited:
                self.logger.info("Photo library access granted (status: \(String(describing: status)))")
                self.isEnabled = true
                self.scheduleBackgroundTask()
                self.performBackup()
            case .denied, .restricted:
                self.logger.warning("Photo library access denied")
                self.defaults.set("Photo library access denied", forKey: Keys.lastError)
            case .notDetermined:
                self.logger.info("Photo library access not yet determined")
            @unknown default:
                self.logger.warning("Unknown photo library authorization status")
            }
        }
    }

    /// Stop backup and cancel scheduled background tasks.
    func stopBackup() {
        isEnabled = false
        BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: backgroundTaskIdentifier)
        logger.info("Photo backup disabled and background tasks cancelled")
    }

    /// Return a JSON string with current backup status for the JS bridge.
    func backupStatus() -> String {
        let status: [String: Any] = [
            "enabled": isEnabled,
            "lastSync": lastSyncTimestamp.timeIntervalSince1970,
            "totalUploaded": totalUploaded,
            "lastError": defaults.string(forKey: Keys.lastError) ?? ""
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: status),
              let json = String(data: data, encoding: .utf8)
        else {
            return "{}"
        }
        return json
    }

    // MARK: - Background Task Handling

    private func scheduleBackgroundTask() {
        let request = BGProcessingTaskRequest(identifier: backgroundTaskIdentifier)
        request.requiresNetworkConnectivity = true
        request.requiresExternalPower = false
        request.earliestBeginDate = Date(timeIntervalSinceNow: 60 * 60) // 1 hour

        do {
            try BGTaskScheduler.shared.submit(request)
            logger.info("Background task scheduled")
        } catch {
            logger.error("Failed to schedule background task: \(error.localizedDescription)")
        }
    }

    private func handleBackgroundTask(_ task: BGProcessingTask) {
        logger.info("Background task started")

        // Schedule the next occurrence
        scheduleBackgroundTask()

        guard isEnabled else {
            logger.info("Backup is disabled, completing background task")
            task.setTaskCompleted(success: true)
            return
        }

        task.expirationHandler = { [weak self] in
            self?.logger.warning("Background task expired before completion")
        }

        performBackup { success in
            task.setTaskCompleted(success: success)
        }
    }

    // MARK: - Backup Logic

    /// Perform the photo backup. Fetches photos since last sync, compresses, and uploads.
    func performBackup(completion: ((Bool) -> Void)? = nil) {
        guard let token = authToken, let userId = userId else {
            logger.error("Cannot perform backup: missing auth token or userId")
            defaults.set("Not authenticated", forKey: Keys.lastError)
            completion?(false)
            return
        }

        let authorizationStatus = PHPhotoLibrary.authorizationStatus(for: .readWrite)
        guard authorizationStatus == .authorized || authorizationStatus == .limited else {
            logger.error("Cannot perform backup: photo library not authorized")
            defaults.set("Photo library not authorized", forKey: Keys.lastError)
            completion?(false)
            return
        }

        logger.info("Starting backup. Last sync: \(self.lastSyncTimestamp)")

        let fetchOptions = PHFetchOptions()
        fetchOptions.predicate = NSPredicate(
            format: "creationDate > %@",
            lastSyncTimestamp as NSDate
        )
        fetchOptions.sortDescriptors = [NSSortDescriptor(key: "creationDate", ascending: true)]
        fetchOptions.fetchLimit = 100 // Process in batches

        let assets = PHAsset.fetchAssets(with: .image, options: fetchOptions)

        guard assets.count > 0 else {
            logger.info("No new photos to back up")
            completion?(true)
            return
        }

        logger.info("Found \(assets.count) photos to back up")

        let group = DispatchGroup()
        var allSucceeded = true
        var latestDate = lastSyncTimestamp

        let imageManager = PHImageManager.default()
        let requestOptions = PHImageRequestOptions()
        requestOptions.isSynchronous = false
        requestOptions.deliveryMode = .highQualityFormat
        requestOptions.isNetworkAccessAllowed = true
        requestOptions.resizeMode = .exact

        assets.enumerateObjects { [weak self] asset, index, stop in
            guard let self = self else {
                stop.pointee = true
                return
            }

            group.enter()

            let targetSize = self.targetSize(for: asset)

            imageManager.requestImage(
                for: asset,
                targetSize: targetSize,
                contentMode: .aspectFit,
                options: requestOptions
            ) { image, info in
                self.uploadQueue.async {
                    self.uploadSemaphore.wait()
                    defer {
                        self.uploadSemaphore.signal()
                        group.leave()
                    }

                    guard let image = image else {
                        self.logger.warning("Failed to load image for asset \(asset.localIdentifier)")
                        allSucceeded = false
                        return
                    }

                    guard let compressedData = image.jpegData(compressionQuality: self.compressionQuality) else {
                        self.logger.warning("Failed to compress image for asset \(asset.localIdentifier)")
                        allSucceeded = false
                        return
                    }

                    let creationDate = asset.creationDate ?? Date()
                    let filename = self.generateFilename(for: asset, date: creationDate)
                    let remotePath = self.remotePath(userId: userId, date: creationDate, filename: filename)

                    let success = self.uploadSync(
                        data: compressedData,
                        remotePath: remotePath,
                        token: token
                    )

                    if success {
                        self.totalUploaded += 1
                        if creationDate > latestDate {
                            latestDate = creationDate
                        }
                        self.logger.info("Uploaded: \(remotePath)")
                    } else {
                        allSucceeded = false
                        self.logger.error("Failed to upload: \(remotePath)")
                    }
                }
            }
        }

        group.notify(queue: .main) { [weak self] in
            guard let self = self else { return }
            if latestDate > self.lastSyncTimestamp {
                self.lastSyncTimestamp = latestDate
            }
            if allSucceeded {
                self.defaults.removeObject(forKey: Keys.lastError)
            }
            self.logger.info("Backup batch complete. Success: \(allSucceeded), total uploaded: \(self.totalUploaded)")
            completion?(allSucceeded)
        }
    }

    // MARK: - Upload

    private func uploadSync(data: Data, remotePath: String, token: String) -> Bool {
        guard let encodedPath = remotePath.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else {
            logger.error("Failed to encode remote path: \(remotePath)")
            return false
        }

        let urlString = "\(supabaseURL)/storage/v1/object/\(supabaseBucket)/\(encodedPath)"
        guard let url = URL(string: urlString) else {
            logger.error("Invalid upload URL: \(urlString)")
            return false
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("image/jpeg", forHTTPHeaderField: "Content-Type")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.httpBody = data
        request.timeoutInterval = 120

        let semaphore = DispatchSemaphore(value: 0)
        var success = false

        let task = URLSession.shared.dataTask(with: request) { [weak self] responseData, response, error in
            defer { semaphore.signal() }

            if let error = error {
                self?.logger.error("Upload network error: \(error.localizedDescription)")
                self?.defaults.set(error.localizedDescription, forKey: Keys.lastError)
                return
            }

            guard let httpResponse = response as? HTTPURLResponse else {
                self?.logger.error("Upload received non-HTTP response")
                return
            }

            if (200...299).contains(httpResponse.statusCode) {
                success = true
            } else {
                let body = responseData.flatMap { String(data: $0, encoding: .utf8) } ?? "no body"
                self?.logger.error("Upload failed with status \(httpResponse.statusCode): \(body)")
                self?.defaults.set("Upload failed: HTTP \(httpResponse.statusCode)", forKey: Keys.lastError)
            }
        }
        task.resume()
        semaphore.wait()

        return success
    }

    // MARK: - Helpers

    private func targetSize(for asset: PHAsset) -> CGSize {
        let width = CGFloat(asset.pixelWidth)
        let height = CGFloat(asset.pixelHeight)

        if width <= maxDimension && height <= maxDimension {
            return CGSize(width: width, height: height)
        }

        let ratio = min(maxDimension / width, maxDimension / height)
        return CGSize(
            width: floor(width * ratio),
            height: floor(height * ratio)
        )
    }

    private func generateFilename(for asset: PHAsset, date: Date) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyyMMdd_HHmmss"
        let timestamp = formatter.string(from: date)
        let shortId = String(asset.localIdentifier.prefix(8))
            .replacingOccurrences(of: "/", with: "")
            .replacingOccurrences(of: "-", with: "")
        return "\(timestamp)_\(shortId).jpg"
    }

    private func remotePath(userId: String, date: Date, filename: String) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM"
        let month = formatter.string(from: date)
        return "\(userId)/\(month)/\(filename)"
    }
}
