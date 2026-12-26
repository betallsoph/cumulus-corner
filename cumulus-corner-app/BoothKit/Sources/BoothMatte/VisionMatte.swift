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
        let answer = try await request.perform(on: picture)
        // The memory of the mask belongs to the answer, not to the buffer. Swift lets go of an
        // answer right after its last use, so without this others already write into it.
        return try withExtendedLifetime(answer) {
            try answer.pixelBuffer.withUnsafeBuffer { MatteMask(pixelBuffer: try Self.copy($0)) }
        }
    }

    /// In memory of its own, because the GPU reads it long after the answer is gone.
    private static func copy(_ mask: CVPixelBuffer) throws -> CVPixelBuffer {
        let (width, height) = (CVPixelBufferGetWidth(mask), CVPixelBufferGetHeight(mask))
        let copy = try MatteMask.buffer(width: width, height: height)
        CVPixelBufferLockBaseAddress(mask, .readOnly)
        CVPixelBufferLockBaseAddress(copy, [])
        defer {
            CVPixelBufferUnlockBaseAddress(copy, [])
            CVPixelBufferUnlockBaseAddress(mask, .readOnly)
        }
        guard let from = CVPixelBufferGetBaseAddress(mask),
            let to = CVPixelBufferGetBaseAddress(copy)
        else { throw MatteMask.NoMemory() }
        for y in 0..<height {
            memcpy(
                to + y * CVPixelBufferGetBytesPerRow(copy),
                from + y * CVPixelBufferGetBytesPerRow(mask), width)
        }
        return copy
    }

    /// Shared by the whole app: on macOS 27.3 Vision itself sometimes crashes when two of these
    /// requests start at the same moment, for example the mirror's and the one for a photo.
    private static let turns = Turns()
}
