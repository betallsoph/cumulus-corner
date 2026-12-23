import CoreVideo

/// Where the live picture comes from: the real camera, the fake one, or later a mirrorless
/// camera. Pictures always have the true direction; only the mirror on screen is flipped.
nonisolated protocol CameraSource: Sendable {
    /// Every format the camera offers.
    func formats() throws -> [CameraFormat]
    /// Starts the camera. A picture that arrives before the previous one was used replaces it,
    /// so late pictures are dropped and never pile up.
    func start() async throws -> CameraFeed
    func stop() async
}

nonisolated struct CameraFeed: Sendable {
    var format: CameraFormat
    /// Read back from the camera after it started, so it shows whether turning it off worked.
    var centerStageActive: Bool
    var frames: AsyncStream<CameraFrame>
}

/// One picture. The buffer is only read after the camera hands it over.
nonisolated struct CameraFrame: @unchecked Sendable {
    var pixelBuffer: CVPixelBuffer
    /// The camera's own timestamp, in seconds.
    var time: Double
}

nonisolated enum CameraError: Error, Equatable {
    case notAllowed
    case noCamera
    case noUsableFormat
    case cannotConnect
}

nonisolated struct CameraFormat: Equatable, Sendable, CustomStringConvertible {
    var width: Int
    var height: Int
    var minFramesPerSecond: Double
    var maxFramesPerSecond: Double
    var pixelFormat: String
    var supportsCenterStage: Bool

    static let wantedFramesPerSecond = 30.0

    /// Cameras report 29.97 or 30.00003 for "30", so a small difference is allowed.
    var reachesWantedRate: Bool { maxFramesPerSecond >= Self.wantedFramesPerSecond - 0.1 }

    var description: String {
        let rates = String(format: "%.2f-%.2f", minFramesPerSecond, maxFramesPerSecond)
        return "\(width)x\(height) \(rates) fps \(pixelFormat)"
            + (supportsCenterStage ? " center-stage" : "")
    }

    /// The most pixels among the formats that reach 30 pictures per second.
    static func bestIndex(in formats: [CameraFormat]) -> Int? {
        formats.indices
            .filter { formats[$0].reachesWantedRate }
            .max { a, b in
                formats[a].width * formats[a].height < formats[b].width * formats[b].height
            }
    }
}
