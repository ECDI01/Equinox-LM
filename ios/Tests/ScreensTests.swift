import WebKit
import XCTest
@testable import EquinoxLM

/// The simulator has no camera, so this checks that the screens load and talk to the app.
final class ScreensTests: XCTestCase {
    @MainActor private func wait(for code: String, in web: WKWebView) async throws {
        for _ in 0..<120 {
            if (try? await web.evaluateJavaScript("!!(\(code))")) as? Bool == true { return }
            try await Task.sleep(nanoseconds: 500_000_000)
        }
        XCTFail("timed out waiting for: \(code)")
    }

    @MainActor func testScreensLoadAndMissingCameraIsExplained() async throws {
        let app = try XCTUnwrap(UIApplication.shared.delegate as? AppDelegate)
        let main = try XCTUnwrap(app.window?.rootViewController as? MainViewController)
        try await wait(for: "window.EquinoxNative&&EquinoxNative.on&&document.querySelector('nav')", in: main.web)
        main.toWeb(["type": "camerror", "reason": "none"])
        try await wait(for: "document.querySelector('.camoff')", in: main.web)
        main.toWeb(["type": "frame", "t": 0.004, "iso": 50.0, "n": 1.8, "y": 0.18, "ys": 0.18, "img": ""])
        try await wait(for: "/EV 10\\.7/.test(document.querySelector('.ev').innerText)", in: main.web)
        _ = try await main.web.evaluateJavaScript("document.querySelector('[data-tab=learn]').click();0")
        try await wait(for: "document.querySelectorAll('[data-lesson]').length===39", in: main.web)
        try await wait(for: "Photos.db&&!Photos.temp", in: main.web)
    }
}
