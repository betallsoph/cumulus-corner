import CoreVideo
import Foundation

/// Where the live picture comes from: the real camera, the fake one, or later a mirrorless
/// camera. Pictures always have the true direction; only the mirror on screen is flipped.
public protocol CameraSource: AnyObject, Sendable {
    /// Every format the camera offers.
    func formats() throws -> [CameraFormat]
    /// Starts the camera. A picture that arrives before the previous one was used replaces it,
    /// so late pictures are dropped and never pile up.
    func start() async throws -> CameraFeed
    /// One photo at the best quality this camera has, as an image file (HEIC or JPEG). Only while
    /// the camera is running.
    func takePhoto() async throws -> Data
    func stop() async
}

public struct CameraFeed: Sendable {
    public var format: CameraFormat
    /// Read back from the camera after it started, so it shows whether turning it off worked.
    public var centerStageActive: Bool
    public var frames: AsyncStream<CameraFrame>
}

/// One picture. The buffer is only read after the camera hands it over.
public struct CameraFrame: @unchecked Sendable {
    public var pixelBuffer: CVPixelBuffer
    /// When the camera took it, in seconds on the Mac's own clock (`CACurrentMediaTime`).
    public var time: Double
}

public enum CameraError: Error, Equatable {
    case notAllowed
    case noCamera
    case noUsableFormat
    case cannotConnect
    case photoFailed
}

public struct CameraFormat: Equatable, Sendable, CustomStringConvertible {
    public var width: Int
    public var height: Int
    public var minFramesPerSecond: Double
    public var maxFramesPerSecond: Double
    public var pixelFormat: String
    public var supportsCenterStage: Bool

    public static let wantedFramesPerSecond = 30.0

    /// Cameras report 29.97 or 30.00003 for "30", so a small difference is allowed.
    var reachesWantedRate: Bool { maxFramesPerSecond >= Self.wantedFramesPerSecond - 0.1 }

    public var description: String {
        let rates = [minFramesPerSecond, maxFramesPerSecond]
            .map { "\(($0 * 100).rounded() / 100)" }.joined(separator: "-")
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
