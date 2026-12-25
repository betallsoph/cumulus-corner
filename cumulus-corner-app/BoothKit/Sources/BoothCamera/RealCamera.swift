@preconcurrency import AVFoundation

/// The camera built into the Mac or its display.
public final class RealCamera: NSObject, CameraSource, @unchecked Sendable {
    /// Every property below is only touched on this queue.
    private let queue = DispatchQueue(label: "booth.camera")
    private var session: AVCaptureSession?
    private var continuation: AsyncStream<CameraFrame>.Continuation?

    public override init() {}

    public func formats() throws -> [CameraFormat] {
        try Self.device().formats.map(Self.describe)
    }

    public func start() async throws -> CameraFeed {
        guard await AVCaptureDevice.requestAccess(for: .video) else { throw CameraError.notAllowed }
        return try await withCheckedThrowingContinuation { reply in
            queue.async { reply.resume(with: Result { try self.startOnQueue() }) }
        }
    }

    public func stop() async {
        await withCheckedContinuation { reply in
            queue.async {
                self.stopOnQueue()
                reply.resume()
            }
        }
    }

    private func startOnQueue() throws -> CameraFeed {
        stopOnQueue()
        let device = try Self.device()
        let formats = device.formats.map(Self.describe)
        guard let index = CameraFormat.bestIndex(in: formats) else {
            throw CameraError.noUsableFormat
        }

        // The app, not Control Center, decides about Center Stage, and it stays off so the
        // framing does not drift between poses.
        AVCaptureDevice.centerStageControlMode = .app
        AVCaptureDevice.isCenterStageEnabled = false

        let session = AVCaptureSession()
        let input = try AVCaptureDeviceInput(device: device)
        let output = AVCaptureVideoDataOutput()
        // The camera's own format, so nothing is converted before the GPU gets it.
        output.videoSettings = [
            kCVPixelBufferPixelFormatTypeKey as String:
                kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            kCVPixelBufferMetalCompatibilityKey as String: true,
        ]
        output.alwaysDiscardsLateVideoFrames = true
        guard session.canAddInput(input), session.canAddOutput(output) else {
            throw CameraError.cannotConnect
        }
        session.addInput(input)
        session.addOutput(output)
        output.setSampleBufferDelegate(self, queue: queue)

        let (frames, continuation) = AsyncStream.makeStream(
            of: CameraFrame.self, bufferingPolicy: .bufferingNewest(1))
        self.continuation = continuation

        // Starting a session resets the format unless the device stays locked meanwhile.
        try device.lockForConfiguration()
        device.activeFormat = device.formats[index]
        if let range = Self.fastestRange(device.formats[index]) {
            let duration = Self.frameDuration(in: range)
            device.activeVideoMinFrameDuration = duration
            device.activeVideoMaxFrameDuration = duration
        }
        session.startRunning()
        device.unlockForConfiguration()

        self.session = session
        return CameraFeed(
            format: Self.describe(device.activeFormat),
            centerStageActive: device.isCenterStageActive, frames: frames)
    }

    private func stopOnQueue() {
        session?.stopRunning()
        session = nil
        continuation?.finish()
        continuation = nil
    }

    /// Cameras attached to this Mac only, never a nearby iPhone.
    private static func device() throws -> AVCaptureDevice {
        let found = AVCaptureDevice.DiscoverySession(
            deviceTypes: [.builtInWideAngleCamera, .external], mediaType: .video,
            position: .unspecified
        ).devices
        guard let device = found.first(where: { !$0.isContinuityCamera }) else {
            throw CameraError.noCamera
        }
        return device
    }

    private static func fastestRange(_ format: AVCaptureDevice.Format) -> AVFrameRateRange? {
        format.videoSupportedFrameRateRanges.max { $0.maxFrameRate < $1.maxFrameRate }
    }

    /// 30 pictures per second, or the camera's own nearest value when it only offers 29.97.
    private static func frameDuration(in range: AVFrameRateRange) -> CMTime {
        let wanted = CMTime(value: 1, timescale: CMTimeScale(CameraFormat.wantedFramesPerSecond))
        return min(max(wanted, range.minFrameDuration), range.maxFrameDuration)
    }

    private static func describe(_ format: AVCaptureDevice.Format) -> CameraFormat {
        let size = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
        let ranges = format.videoSupportedFrameRateRanges
        let code = CMFormatDescriptionGetMediaSubType(format.formatDescription)
        let letters = [24, 16, 8, 0].map { UInt8(truncatingIfNeeded: code >> $0) }
        return CameraFormat(
            width: Int(size.width), height: Int(size.height),
            minFramesPerSecond: ranges.map(\.minFrameRate).min() ?? 0,
            maxFramesPerSecond: ranges.map(\.maxFrameRate).max() ?? 0,
            pixelFormat: String(decoding: letters, as: UTF8.self),
            supportsCenterStage: format.isCenterStageSupported)
    }
}

extension RealCamera: AVCaptureVideoDataOutputSampleBufferDelegate {
    public func captureOutput(
        _ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
        from connection: AVCaptureConnection
    ) {
        guard let picture = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        var time = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        if let clock = session?.synchronizationClock {
            time = CMSyncConvertTime(time, from: clock, to: CMClockGetHostTimeClock())
        }
        continuation?.yield(CameraFrame(pixelBuffer: picture, time: time.seconds))
    }
}
