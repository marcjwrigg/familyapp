import SwiftUI
import WebKit
import os.log

// MARK: - WebView SwiftUI Wrapper

struct WebView: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.add(context.coordinator, name: "familyApp")

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.bounces = true
        webView.isOpaque = false
        webView.backgroundColor = .systemBackground

        // Pull-to-refresh
        let refreshControl = UIRefreshControl()
        refreshControl.addTarget(
            context.coordinator,
            action: #selector(Coordinator.handleRefresh(_:)),
            for: .valueChanged
        )
        webView.scrollView.refreshControl = refreshControl
        context.coordinator.webView = webView

        let request = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad)
        webView.load(request)

        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        // No dynamic updates needed
    }

    // MARK: - Coordinator

    class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        private let logger = Logger(subsystem: "com.familyapp", category: "WebView")
        weak var webView: WKWebView?

        // MARK: Pull-to-Refresh

        @objc func handleRefresh(_ sender: UIRefreshControl) {
            logger.info("Pull-to-refresh triggered")
            webView?.reload()
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
                sender.endRefreshing()
            }
        }

        // MARK: WKScriptMessageHandler

        func userContentController(
            _ userContentController: WKUserContentController,
            didReceive message: WKScriptMessage
        ) {
            guard message.name == "familyApp" else { return }

            guard let body = message.body as? [String: Any],
                  let action = body["action"] as? String
            else {
                logger.warning("Received malformed message from JS bridge")
                return
            }

            switch action {
            case "setAuthToken":
                guard let token = body["token"] as? String,
                      let userId = body["userId"] as? String
                else {
                    logger.error("setAuthToken missing token or userId")
                    return
                }
                logger.info("Auth token received for user: \(userId, privacy: .private)")
                handleAuthToken(token: token, userId: userId)

            case "enablePhotoBackup":
                logger.info("Photo backup enable requested")
                PhotoBackupManager.shared.requestAuthorizationAndStart()

            case "disablePhotoBackup":
                logger.info("Photo backup disable requested")
                PhotoBackupManager.shared.stopBackup()

            case "getBackupStatus":
                let status = PhotoBackupManager.shared.backupStatus()
                let js = "window.dispatchEvent(new CustomEvent('backupStatus', { detail: \(status) }));"
                webView?.evaluateJavaScript(js) { _, error in
                    if let error = error {
                        self.logger.error("Failed to send backup status: \(error.localizedDescription)")
                    }
                }

            default:
                logger.warning("Unknown JS bridge action: \(action)")
            }
        }

        // MARK: WKNavigationDelegate

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let requestURL = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }

            // Allow navigations within the app's domain
            if let host = requestURL.host,
               host.contains("your-app.vercel.app") || host == "localhost" {
                decisionHandler(.allow)
                return
            }

            // Open external links in Safari
            if navigationAction.navigationType == .linkActivated {
                logger.info("Opening external link in Safari: \(requestURL.absoluteString, privacy: .public)")
                UIApplication.shared.open(requestURL)
                decisionHandler(.cancel)
                return
            }

            decisionHandler(.allow)
        }

        func webView(
            _ webView: WKWebView,
            didStartProvisionalNavigation navigation: WKNavigation!
        ) {
            logger.debug("Navigation started: \(webView.url?.absoluteString ?? "unknown", privacy: .public)")
        }

        func webView(
            _ webView: WKWebView,
            didFinish navigation: WKNavigation!
        ) {
            logger.info("Navigation finished: \(webView.url?.absoluteString ?? "unknown", privacy: .public)")
        }

        func webView(
            _ webView: WKWebView,
            didFail navigation: WKNavigation!,
            withError error: Error
        ) {
            logger.error("Navigation failed: \(error.localizedDescription)")
            showOfflineFallback(in: webView)
        }

        func webView(
            _ webView: WKWebView,
            didFailProvisionalNavigation navigation: WKNavigation!,
            withError error: Error
        ) {
            logger.error("Provisional navigation failed: \(error.localizedDescription)")
            showOfflineFallback(in: webView)
        }

        // MARK: Helpers

        private func handleAuthToken(token: String, userId: String) {
            PhotoBackupManager.shared.configure(authToken: token, userId: userId)
        }

        private func showOfflineFallback(in webView: WKWebView) {
            let html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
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
                        background: #007AFF;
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
            """
            webView.loadHTMLString(html, baseURL: nil)
        }
    }
}
