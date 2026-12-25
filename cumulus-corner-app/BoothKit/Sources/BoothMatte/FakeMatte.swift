import CoreVideo

/// Says that the left half of every picture is a person.
public struct FakeMatte: Matte {
    public struct NoMemory: Error {}

    public init() {}

    public func mask(of picture: CVPixelBuffer) async throws -> MatteMask {
        let (width, height) = (256, 144)
        var created: CVPixelBuffer?
        let options =
            [
                kCVPixelBufferIOSurfacePropertiesKey: [String: Any](),
                kCVPixelBufferMetalCompatibilityKey: true,
            ] as CFDictionary
        CVPixelBufferCreate(
            nil, width, height, kCVPixelFormatType_OneComponent8, options, &created)
        guard let buffer = created else { throw NoMemory() }
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        guard let base = CVPixelBufferGetBaseAddress(buffer) else { throw NoMemory() }
        for y in 0..<height {
            let row = base + y * CVPixelBufferGetBytesPerRow(buffer)
            memset(row, 255, width / 2)
            memset(row + width / 2, 0, width - width / 2)
        }
        return MatteMask(pixelBuffer: buffer)
    }
}
