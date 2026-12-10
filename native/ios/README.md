# QScans ShazamKit iOS bridge

The QScans website is a Vite/React web app. Apple's ShazamKit framework is an Apple-platform SDK; it cannot be loaded directly by a normal browser page. This bridge lets a native iOS host expose ShazamKit to the existing Sound Detector screen.

## Integration steps

1. Add this Swift file to the iOS app target that hosts QScans in a WKWebView.
2. In Xcode, add the ShazamKit capability to the app target (Signing & Capabilities).
3. Add NSMicrophoneUsageDescription to the app's Info.plist, with a clear explanation that microphone audio is used to identify music.
4. Create the WKWebView, then retain an instance of QScansShazamKitBridge(webView: webView) for the lifetime of that web view.
5. Build and test on a physical supported iPhone/iPad with microphone permission enabled.

The React screen sends { action: "start" } to the qscansShazamKit message handler and listens for the qscans:shazam-result browser event. The bridge returns the matched title, artist and (when supplied by ShazamKit) Apple Music URL.

## Important

- This native bridge is an integration source file, not a deployed iOS app or a completed App Store build.
- ShazamKit matching requires the native iOS host, the ShazamKit capability and microphone permission. It will not run in Chrome, Edge, or a regular PWA.
- No Shazam API key is required for on-device ShazamKit catalog matching. Apple platform signing and capability configuration are still required.
- The bridge processes live microphone audio for matching. Explain this clearly in the app's privacy notice and request permission only after the user taps Identify.

## Android support

The QScans Sound Detector web UI also supports an Android WebView bridge. See `native/android/QScansShazamKitBridge.kt` for the Android adapter and the setup instructions above. The Android host must bundle Apple's ShazamKit AAR and inject a `DeveloperTokenProvider` backed by a short-lived token endpoint. Apple requires an Apple Developer token for matching against the Shazam catalog; keep the Media ID private key server-side.
