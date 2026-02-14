# Keep the JavaScript interface methods
-keepclassmembers class com.familyapp.MainActivity$FamilyAppBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# OkHttp
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }
