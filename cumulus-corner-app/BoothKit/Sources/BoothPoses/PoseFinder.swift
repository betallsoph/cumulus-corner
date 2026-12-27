import BoothCore
import BoothMatte
import CoreVideo
import Vision

/// Finds everybody's arms in a camera picture. Every way of doing it stands behind this door.
public protocol PoseReader: Sendable {
    func bodies(in picture: CVPixelBuffer) async throws -> [Body]
}

/// Sees every pose at once in every picture, so whatever is asked for is copied.
public struct FakePoses: PoseReader {
    public init() {}

    public func bodies(in picture: CVPixelBuffer) async throws -> [Body] { Pose.all.map(\.body) }
}

/// Apple's own model that comes with macOS.
public struct PoseFinder: PoseReader {
    /// Vision is unsure about points below this. It gives 0 to points it did not find.
    static let surest: Float = 0.3

    public init() {}

    /// The first look on a Mac can take seconds, because macOS gets its model ready, and the
    /// mirror waits for the same part of the Mac. Call this before customers see it.
    public func prepare() async throws {
        var created: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, 640, 480, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            [kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary, &created)
        if let picture = created { _ = try await bodies(in: picture) }
    }

    public func bodies(in picture: CVPixelBuffer) async throws -> [Body] {
        var request = DetectHumanBodyPoseRequest()
        request.detectsHands = false
        let shape =
            Double(CVPixelBufferGetWidth(picture)) / Double(CVPixelBufferGetHeight(picture))

        await VisionMatte.turns.take()
        defer { VisionMatte.turns.giveBack() }
        return try await request.perform(on: picture).map { Self.body(of: $0, shape: shape) }
    }

    /// `shape` is the picture's width divided by its height.
    private static func body(of person: HumanBodyPoseObservation, shape: Double) -> Body {
        var points: [Body.Joint: SIMD2<Double>] = [:]
        for joint in Body.Joint.allCases {
            guard let found = person.joint(for: joint.name), found.confidence >= surest
            else { continue }
            points[joint] = place(x: found.location.x, y: found.location.y, shape: shape)
        }
        return Body(points)
    }

    /// Vision counts from 0 to 1 in both directions, starting at the bottom left.
    static func place(x: Double, y: Double, shape: Double) -> SIMD2<Double> {
        [x * shape, 1 - y]
    }
}

extension Body.Joint {
    fileprivate var name: HumanBodyPoseObservation.JointName {
        switch self {
        case .leftShoulder: .leftShoulder
        case .leftElbow: .leftElbow
        case .leftWrist: .leftWrist
        case .rightShoulder: .rightShoulder
        case .rightElbow: .rightElbow
        case .rightWrist: .rightWrist
        }
    }
}
