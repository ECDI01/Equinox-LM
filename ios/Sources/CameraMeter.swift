import AVFoundation
import CoreImage
import UIKit

/// Reads the back camera's live exposure and picture. Nothing is saved.
final class CameraMeter: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    private let session = AVCaptureSession()
    private let queue = DispatchQueue(label: "au.equinoxlm.meter")
    private let context = CIContext(options: [.useSoftwareRenderer: false])
    private let send: ([String: Any]) -> Void
    private var device: AVCaptureDevice?
    private var last = 0.0
    private var spot = CGPoint(x: -1, y: -1)        // used only on queue

    /// Linear light for each 8-bit value (sRGB curve).
    private let linear: [Double] = (0..<256).map {
        let v = Double($0) / 255
        return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4)
    }

    init(send: @escaping ([String: Any]) -> Void) {
        self.send = send
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(interrupted), name: .AVCaptureSessionWasInterrupted, object: session)
        NotificationCenter.default.addObserver(self, selector: #selector(interrupted), name: .AVCaptureSessionRuntimeError, object: session)
    }

    func setSpot(x: Double, y: Double) { queue.async { self.spot = CGPoint(x: x, y: y) } }

    func start() {
        queue.async {
            if self.device == nil, !self.configure() { return }
            if !self.session.isRunning { self.session.startRunning() }
        }
    }

    func stop() { queue.async { if self.session.isRunning { self.session.stopRunning() } } }

    private func fail(_ reason: String) { send(["type": "camerror", "reason": reason]) }

    @objc private func interrupted(_ note: Notification) {
        if let raw = note.userInfo?[AVCaptureSessionInterruptionReasonKey] as? Int,
           raw == AVCaptureSession.InterruptionReason.videoDeviceNotAvailableInBackground.rawValue { return }
        fail("busy")
    }

    private func configure() -> Bool {
        guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else { fail("none"); return false }
        guard let input = try? AVCaptureDeviceInput(device: camera) else { fail("busy"); return false }
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.sessionPreset = .vga640x480
        let output = AVCaptureVideoDataOutput()
        output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
        output.alwaysDiscardsLateVideoFrames = true
        output.setSampleBufferDelegate(self, queue: queue)
        guard session.canAddInput(input), session.canAddOutput(output) else { fail("busy"); return false }
        session.addInput(input)
        session.addOutput(output)
        if let link = output.connection(with: .video) {
            if #available(iOS 17.0, *) {
                if link.isVideoRotationAngleSupported(90) { link.videoRotationAngle = 90 }
            } else if link.isVideoOrientationSupported { link.videoOrientation = .portrait }
        }
        if (try? camera.lockForConfiguration()) != nil {
            if camera.isExposureModeSupported(.continuousAutoExposure) { camera.exposureMode = .continuousAutoExposure }
            if camera.isFocusModeSupported(.continuousAutoFocus) { camera.focusMode = .continuousAutoFocus }
            camera.unlockForConfiguration()
        }
        device = camera
        return true
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer, from connection: AVCaptureConnection) {
        let now = CACurrentMediaTime()
        guard now - last > 0.09, let camera = device, let buffer = CMSampleBufferGetImageBuffer(sample) else { return }
        let time = CMTimeGetSeconds(camera.exposureDuration)
        guard time.isFinite, time > 0, camera.iso > 0 else { return }
        last = now

        let w = CVPixelBufferGetWidth(buffer), h = CVPixelBufferGetHeight(buffer)
        var cutW = w, cutH = w * 3 / 4
        if cutH > h { cutH = h; cutW = h * 4 / 3 }
        let left = (w - cutW) / 2, top = (h - cutH) / 2
        guard let light = measure(buffer, left, top, cutW, cutH) else { return }

        // Core Image counts from the bottom; the cut is centred, so the rectangle is the same either way.
        let image = CIImage(cvPixelBuffer: buffer).cropped(to: CGRect(x: left, y: top, width: cutW, height: cutH))
        guard let made = context.createCGImage(image, from: image.extent),
              let jpeg = UIImage(cgImage: made).jpegData(compressionQuality: 0.6) else { return }
        send(["type": "frame", "t": time, "iso": Double(camera.iso), "n": Double(camera.lensAperture),
              "y": light.mean, "ys": light.spot, "img": jpeg.base64EncodedString()])
    }

    private func measure(_ buffer: CVPixelBuffer, _ left: Int, _ top: Int, _ w: Int, _ h: Int) -> (mean: Double, spot: Double)? {
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(buffer)?.assumingMemoryBound(to: UInt8.self) else { return nil }
        let row = CVPixelBufferGetBytesPerRow(buffer)
        let cx = Double(spot.x) * Double(w), cy = Double(spot.y) * Double(h), r = Double(w) * 0.05
        var sum = 0.0, n = 0.0, spotSum = 0.0, spotN = 0.0
        for y in stride(from: 0, to: h, by: 2) {
            for x in stride(from: 0, to: w, by: 2) {
                let p = base + (y + top) * row + (x + left) * 4
                let l = 0.0722 * linear[Int(p[0])] + 0.7152 * linear[Int(p[1])] + 0.2126 * linear[Int(p[2])]
                sum += l; n += 1
                let dx = Double(x) - cx, dy = Double(y) - cy
                if dx * dx + dy * dy <= r * r { spotSum += l; spotN += 1 }
            }
        }
        let mean = sum / max(n, 1)
        return (mean, spotN > 0 ? spotSum / spotN : mean)
    }
}
