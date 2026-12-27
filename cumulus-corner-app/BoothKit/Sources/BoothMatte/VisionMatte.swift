import CoreVideo
import Vision

/// Apple's own person segmentation, built into macOS.
public final class VisionMatte: Matte {
    public enum Level: String, CaseIterable, Sendable {
        case fast, balanced, accurate
    }

    /// It remembers earlier pictures, so every camera feed needs its own.
    private let request: GeneratePersonSegmentationRequest

    public init(_ level: Level) {
        request = GeneratePersonSegmentationRequest()
        request.qualityLevel =
            switch level {
            case .fast: .fast
            case .balanced: .balanced
            case .accurate: .accurate
            }
        request.outputPixelFormatType = kCVPixelFormatType_OneComponent8
    }

    public func mask(of picture: CVPixelBuffer) async throws -> MatteMask {
        await Self.turns.take()
        defer { Self.turns.giveBack() }
        return try await request.perform(on: picture).pixelBuffer.withUnsafeBuffer {
            MatteMask(pixelBuffer: $0)
        }
    }

    /// Shared by the whole app: on macOS 27.3 Vision itself sometimes crashes when two of these
    /// requests start at the same moment, for example the mirror's and the one for a photo.
    /// Finding poses waits here too.
    package static let turns = Turns()
}
