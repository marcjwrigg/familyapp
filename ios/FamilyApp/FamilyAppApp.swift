import SwiftUI

@main
struct FamilyAppApp: App {
    var body: some Scene {
        WindowGroup {
            WebView(url: URL(string: "https://your-app.vercel.app")!)
                .ignoresSafeArea()
        }
    }
}
