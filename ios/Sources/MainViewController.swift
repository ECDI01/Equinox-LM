import AVFoundation
import CoreLocation
import UIKit
import WebKit

final class MainViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, CLLocationManagerDelegate {
    private(set) var web: WKWebView!
    private var meter: CameraMeter!
    private var wantMeter = false
    private lazy var store = Store { [weak self] in self?.toWeb($0) }
    private var active = true
    private var awake = false          // the long exposure countdown keeps the screen on
    private let places = CLLocationManager()
    private var locating = false

    private var dark = true
    override var preferredStatusBarStyle: UIStatusBarStyle { dark ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black   // matches the loading screen
        meter = CameraMeter { [weak self] message in self?.toWeb(message) }

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(WebFiles(), forURLScheme: WebFiles.scheme)
        config.userContentController.add(self, name: "equinox")
        web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor), web.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor), web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)])
        web.load(URLRequest(url: URL(string: "\(WebFiles.scheme)://app/index.html")!))

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(resumed), name: UIApplication.didBecomeActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(paused), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    // The phone's own camera screen covers this one while a lesson photo is taken.
    override func viewWillDisappear(_ animated: Bool) { super.viewWillDisappear(animated); active = false; update(ask: false) }
    override func viewDidAppear(_ animated: Bool) { super.viewDidAppear(animated); active = true; update(ask: false) }
    @objc private func resumed() { active = true; update(ask: false) }
    @objc private func paused() { active = false; update(ask: false) }

    private func update(ask: Bool) {
        let on = wantMeter && active
        UIApplication.shared.isIdleTimerDisabled = on || (awake && active)
        guard on else { meter.stop(); return }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: meter.start()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] ok in
                DispatchQueue.main.async { if ok { self?.update(ask: false) } else { self?.denied() } }
            }
        default:
            if ask, let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) } else { denied() }
        }
    }

    private func denied() { toWeb(["type": "camerror", "reason": "denied"]) }

    func toWeb(_ message: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: message), let text = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { self.web.evaluateJavaScript("window.EquinoxNative&&EquinoxNative.receive(\(text));0", completionHandler: nil) }
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let text = message.body as? String, let data = text.data(using: .utf8),
              let m = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let type = m["type"] as? String else { return }
        switch type {
        case "meter": wantMeter = m["on"] as? Bool ?? false; update(ask: m["ask"] as? Bool ?? false)
        case "ready":
            let ink = UIColor(red: 17 / 255, green: 17 / 255, blue: 17 / 255, alpha: 1)
            view.backgroundColor = ink; web.backgroundColor = ink
        case "theme":
            dark = m["dark"] as? Bool ?? true
            let back = dark ? UIColor(red: 22 / 255, green: 22 / 255, blue: 22 / 255, alpha: 1) : UIColor.white
            view.backgroundColor = back; web.backgroundColor = back
            setNeedsStatusBarAppearanceUpdate()
        case "awake": awake = m["on"] as? Bool ?? false; update(ask: false)
        case "store":
            let ask = m["ask"] as? String ?? ""
            Task { @MainActor in
                switch ask {
                case "buy": await store.buy()
                case "restore": await store.restore()
                default: await store.state()
                }
            }
        case "locate": locating = true; places.delegate = self; findPlace()
        case "spot": meter.setSpot(x: m["x"] as? Double ?? -1, y: m["y"] as? Double ?? -1)
        case "share": share(m["data"] as? String ?? "")
        default: break
        }
    }

    // Rough location for the planner, only when the button is pressed. It never leaves the phone.
    private func findPlace() {
        guard locating else { return }
        switch places.authorizationStatus {
        case .notDetermined: places.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: places.desiredAccuracy = kCLLocationAccuracyKilometer; places.requestLocation()
        default: locating = false; toWeb(["type": "location", "reason": "denied"])
        }
    }
    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) { if m.authorizationStatus != .notDetermined { findPlace() } }
    func locationManager(_ m: CLLocationManager, didUpdateLocations found: [CLLocation]) {
        guard locating, let c = found.last?.coordinate else { return }
        locating = false; toWeb(["type": "location", "lat": c.latitude, "lon": c.longitude])
    }
    func locationManager(_ m: CLLocationManager, didFailWithError error: Error) {
        guard locating else { return }
        locating = false; toWeb(["type": "location", "reason": "none"])
    }

    private func share(_ base64: String) {
        guard let data = Data(base64Encoded: base64) else { return }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("equinox-lm-comparison.jpg")
        do { try data.write(to: file) } catch { return toWeb(["type": "toast", "text": "The image couldn’t be shared."]) }
        present(UIActivityViewController(activityItems: [file], applicationActivities: nil), animated: true)
    }

    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == WebFiles.scheme { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}
