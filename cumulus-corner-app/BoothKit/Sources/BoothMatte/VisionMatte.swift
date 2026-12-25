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
        try await request.perform(on: picture).pixelBuffer.withUnsafeBuffer {
            MatteMask(pixelBuffer: $0)
        }
    }
}
