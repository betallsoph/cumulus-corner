@preconcurrency import AVFoundation

/// A camera built into the Mac or its display, a plugged-in one, or an iPhone.
public final class RealCamera: NSObject, CameraSource, @unchecked Sendable {
    /// Every property below is only touched on this queue.
    private let queue = DispatchQueue(label: "booth.camera")
    private var session: AVCaptureSession?
    private var continuation: AsyncStream<CameraFrame>.Continuation?
    private var photoOutput: AVCapturePhotoOutput?
    /// Every photo being taken. The system does not keep the delegate alive by itself.
    private var captures: [Int64: Capture] = [:]

    private struct Capture {
        var delegate: PhotoDelegate
        var reply: CheckedContinuation<Data, any Error>
    }

    private let cameraID: String?

    /// Without an id: the first camera attached to this Mac, never a nearby iPhone.
    public init(id: String? = nil) {
        cameraID = id
    }

    /// Everything that can be used now. An iPhone is on the list while it is plugged in or near,
    /// locked, and signed in to the same Apple Account as this Mac.
    public static func cameras() -> [CameraInfo] {
        devices().map {
            CameraInfo(id: $0.uniqueID, name: $0.localizedName, isPhone: $0.isContinuityCamera)
        }
    }

    public func formats() throws -> [CameraFormat] {
        try device().formats.map(Self.describe)
    }

    public func start() async throws -> CameraFeed {
        guard await AVCaptureDevice.requestAccess(for: .video) else { throw CameraError.notAllowed }
        return try await withCheckedThrowingContinuation { reply in
            queue.async { reply.resume(with: Result { try self.startOnQueue() }) }
        }
    }

    public func takePhoto() async throws -> Data {
        try await withCheckedThrowingContinuation { reply in
            queue.async { self.takePhotoOnQueue(reply) }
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
        let device = try self.device()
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
        let photoOutput = AVCapturePhotoOutput()
        guard session.canAddInput(input) else { throw CameraError.cannotConnect }
        session.addInput(input)
        for output in [output, photoOutput] as [AVCaptureOutput] {
            guard session.canAddOutput(output) else { throw CameraError.cannotConnect }
            session.addOutput(output)
            // The true direction; only the mirror on screen is flipped.
            if let connection = output.connection(with: .video),
                connection.isVideoMirroringSupported
            {
                connection.automaticallyAdjustsVideoMirroring = false
                connection.isVideoMirrored = false
            }
        }
        photoOutput.maxPhotoQualityPrioritization = .quality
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
        // Set before the start, because changing it later rebuilds the whole picture chain.
        if let size = Self.largestPhoto(device.activeFormat) {
            photoOutput.maxPhotoDimensions = size
        }
        session.startRunning()
        device.unlockForConfiguration()

        self.session = session
        self.photoOutput = photoOutput
        return CameraFeed(
            format: Self.describe(device.activeFormat),
            centerStageActive: device.isCenterStageActive, frames: frames)
    }

    private func stopOnQueue() {
        session?.stopRunning()
        session = nil
        continuation?.finish()
        continuation = nil
        photoOutput = nil
        for id in captures.keys { finishPhoto(id, .failure(CameraError.photoFailed)) }
    }

    private func takePhotoOnQueue(_ reply: CheckedContinuation<Data, any Error>) {
        // Asking a camera that is not running raises an exception Swift cannot catch.
        guard let photoOutput, session?.isRunning == true,
            photoOutput.connection(with: .video)?.isActive == true
        else { return reply.resume(throwing: CameraError.photoFailed) }

        // Little compression, because the photo is printed. 1.0 would mean lossless, far bigger.
        let codec: AVVideoCodecType =
            photoOutput.availablePhotoCodecTypes.contains(.hevc) ? .hevc : .jpeg
        let settings = AVCapturePhotoSettings(format: [
            AVVideoCodecKey: codec,
            AVVideoCompressionPropertiesKey: [AVVideoQualityKey: 0.95],
        ])
        let size = photoOutput.maxPhotoDimensions
        if size.width > 0, size.height > 0 { settings.maxPhotoDimensions = size }
        settings.photoQualityPrioritization = .quality

        let id = settings.uniqueID
        let delegate = PhotoDelegate { result in
            self.queue.async { self.finishPhoto(id, result) }
        }
        captures[id] = Capture(delegate: delegate, reply: reply)
        photoOutput.capturePhoto(with: settings, delegate: delegate)
        // A phone that is pulled out at this moment may never answer.
        queue.asyncAfter(deadline: .now() + 10) {
            self.finishPhoto(id, .failure(CameraError.photoFailed))
        }
    }

    /// Only the first answer for a photo counts.
    private func finishPhoto(_ id: Int64, _ result: Result<Data, any Error>) {
        captures.removeValue(forKey: id)?.reply.resume(with: result)
    }

    private func device() throws -> AVCaptureDevice {
        let found = Self.devices()
        guard
            let device = found.first(where: {
                cameraID == nil ? !$0.isContinuityCamera : $0.uniqueID == cameraID
            })
        else { throw CameraError.noCamera }
        return device
    }

    private static func devices() -> [AVCaptureDevice] {
        AVCaptureDevice.DiscoverySession(
            deviceTypes: [.builtInWideAngleCamera, .external, .continuityCamera],
            mediaType: .video, position: .unspecified
        ).devices
    }

    private static func largestPhoto(_ format: AVCaptureDevice.Format) -> CMVideoDimensions? {
        format.supportedMaxPhotoDimensions.max {
            Int($0.width) * Int($0.height) < Int($1.width) * Int($1.height)
        }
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

/// Listens for one photo.
private final class PhotoDelegate: NSObject, AVCapturePhotoCaptureDelegate, Sendable {
    private let done: @Sendable (Result<Data, any Error>) -> Void

    init(done: @escaping @Sendable (Result<Data, any Error>) -> Void) {
        self.done = done
    }

    func photoOutput(
        _ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto,
        error: (any Error)?
    ) {
        if let error { return done(.failure(error)) }
        guard let file = photo.fileDataRepresentation() else {
            return done(.failure(CameraError.photoFailed))
        }
        done(.success(file))
    }

    /// Comes last, also when no photo was made at all.
    func photoOutput(
        _ output: AVCapturePhotoOutput,
        didFinishCaptureFor resolvedSettings: AVCaptureResolvedPhotoSettings,
        error: (any Error)?
    ) {
        if let error { done(.failure(error)) }
    }
}
