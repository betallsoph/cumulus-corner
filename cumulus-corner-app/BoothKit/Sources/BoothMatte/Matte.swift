import CoreVideo

/// Finds the people in a picture. Every way of doing it stands behind this door, so changing the
/// model touches nothing else.
public protocol Matte: Sendable {
    /// Pictures of one camera, one after the other: a model may remember the picture before.
    func mask(of picture: CVPixelBuffer) async throws -> MatteMask
}

/// White where there is a person, black elsewhere, one byte per pixel. It covers the whole
/// picture but may have another size.
public struct MatteMask: @unchecked Sendable {
    /// Only read from here on.
    public let pixelBuffer: CVPixelBuffer
}
