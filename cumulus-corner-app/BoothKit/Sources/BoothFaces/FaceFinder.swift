import BoothMatte
import BoothRender
import CoreGraphics
import CoreVideo
import Vision

/// Finds every face in a camera picture, and the eyes, eyebrows and lips in it, with Apple's own
/// model that comes with macOS.
public struct FaceFinder: Sendable {
    public init() {}

    public func faces(in picture: CVPixelBuffer) async throws -> [LiveFace] {
        await VisionMatte.turns.take()
        defer { VisionMatte.turns.giveBack() }
        return try await DetectFaceLandmarksRequest().perform(on: picture).map(Self.face)
    }

    private static func face(_ found: FaceObservation) -> LiveFace {
        // In a picture of 1 by 1, places in the picture are the shares we need.
        let whole = CGSize(width: 1, height: 1)
        let parts = found.landmarks.map {
            [$0.leftEye, $0.rightEye, $0.outerLips, $0.leftEyebrow, $0.rightEyebrow]
        }
        return LiveFace(
            box: found.boundingBox.toImageCoordinates(whole, origin: .upperLeft),
            sharp: (parts ?? []).compactMap {
                around($0.pointsInImageCoordinates(whole, origin: .upperLeft))
            })
    }

    /// The smallest box with all points in it, and a little more for lashes and the edge of the lips.
    static func around(_ points: [CGPoint]) -> CGRect? {
        guard let first = points.first else { return nil }
        let box = points.dropFirst().reduce(CGRect(origin: first, size: .zero)) {
            $0.union(CGRect(origin: $1, size: .zero))
        }
        return box.width > 0 ? box.insetBy(dx: -box.width * 0.15, dy: -box.width * 0.15) : nil
    }
}
