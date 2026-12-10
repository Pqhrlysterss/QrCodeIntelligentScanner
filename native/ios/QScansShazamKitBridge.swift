import AVFoundation
import ShazamKit
import WebKit

/// Native iOS bridge for the QScans Sound Detector.
/// Add the ShazamKit capability to the iOS app target and set
/// NSMicrophoneUsageDescription in Info.plist before registering this bridge.
final class QScansShazamKitBridge: NSObject, WKScriptMessageHandler, SHSessionDelegate {
    private weak var webView: WKWebView?
    private let audioEngine = AVAudioEngine()
    private lazy var shazamSession = SHSession()
    private var isListening = false

    init(webView: WKWebView) {
        self.webView = webView
        super.init()
        shazamSession.delegate = self
        webView.configuration.userContentController.add(self, name: "qscansShazamKit")
    }

    deinit {
        stopListening()
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "qscansShazamKit")
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "qscansShazamKit",
              let body = message.body as? [String: Any],
              body["action"] as? String == "start" else { return }
        requestMicrophoneAndStart()
    }

    private func requestMicrophoneAndStart() {
        AVAudioSession.sharedInstance().requestRecordPermission { [weak self] granted in
            DispatchQueue.main.async {
                guard let self else { return }
                guard granted else {
                    self.sendToWeb(["title": NSNull(), "error": "Microphone permission was denied."])
                    return
                }
                self.startListening()
            }
        }
    }

    private func startListening() {
        guard !isListening else { return }
        do {
            let audioSession = AVAudioSession.sharedInstance()
            try audioSession.setCategory(.record, mode: .measurement, options: [.duckOthers])
            try audioSession.setActive(true)

            let input = audioEngine.inputNode
            let format = input.outputFormat(forBus: 0)
            input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, audioTime in
                self?.shazamSession.matchStreamingBuffer(buffer, at: audioTime)
            }

            audioEngine.prepare()
            try audioEngine.start()
            isListening = true
            sendToWeb(["status": "listening"])
        } catch {
            stopListening()
            sendToWeb(["title": NSNull(), "error": error.localizedDescription])
        }
    }

    private func stopListening() {
        if audioEngine.isRunning { audioEngine.stop() }
        audioEngine.inputNode.removeTap(onBus: 0)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        isListening = false
    }

    func session(_ session: SHSession, didFind match: SHMatch) {
        let item = match.mediaItems.first
        var result: [String: Any] = [
            "title": item?.title ?? "Unknown title",
            "artist": item?.artist ?? "Unknown artist"
        ]
        if let url = item?.appleMusicURL { result["appleMusicURL"] = url.absoluteString }
        stopListening()
        sendToWeb(result)
    }

    func session(_ session: SHSession, didNotFindMatchFor signature: SHSignature, error: Error?) {
        if let error {
            sendToWeb(["title": NSNull(), "error": error.localizedDescription])
        }
    }

    private func sendToWeb(_ payload: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: [.fragmentsAllowed]),
              let json = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(
                "window.dispatchEvent(new CustomEvent('qscans:shazam-result', { detail: \(json) }));"
            )
        }
    }
}
