import CoreVideo
import QuartzCore

/// Plays drawn pictures: red on the left, blue on the right, with a white bar moving across.
/// The two halves make it easy to see whether a picture is flipped.
public final class FakeCamera: CameraSource {
    public static let format = CameraFormat(
        width: 1280, height: 720, minFramesPerSecond: 30, maxFramesPerSecond: 30,
        pixelFormat: "420v", supportsCenterStage: false)

    public init() {}

    public func formats() -> [CameraFormat] { [Self.format] }

    public func start() async throws -> CameraFeed {
        let (frames, continuation) = AsyncStream.makeStream(
            of: CameraFrame.self, bufferingPolicy: .bufferingNewest(1))
        let task = Task.detached {
            var index = 0
            let start = ContinuousClock.now
            while !Task.isCancelled {
                if let picture = Self.picture(index) {
                    continuation.yield(
                        CameraFrame(pixelBuffer: picture, time: CACurrentMediaTime()))
                }
                index += 1
                // Counted from the start, so the time for drawing does not slow the camera down.
                try? await Task.sleep(until: start + .seconds(Double(index) / 30))
            }
        }
        continuation.onTermination = { _ in task.cancel() }
        return CameraFeed(format: Self.format, centerStageActive: false, frames: frames)
    }

    /// The pictures stop when the reader lets go of the stream.
    public func stop() async {}

    /// Brightness and the two color numbers of Rec. 709 in video range, like a real camera.
    private static let red: (UInt8, UInt8, UInt8) = (63, 102, 240)
    private static let blue: (UInt8, UInt8, UInt8) = (32, 240, 118)
    private static let white: (UInt8, UInt8, UInt8) = (235, 128, 128)

    static func picture(_ index: Int) -> CVPixelBuffer? {
        var created: CVPixelBuffer?
        let options =
            [
                kCVPixelBufferIOSurfacePropertiesKey: [String: Any](),
                kCVPixelBufferMetalCompatibilityKey: true,
            ] as CFDictionary
        CVPixelBufferCreate(
            nil, format.width, format.height, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            options, &created)
        guard let buffer = created else { return nil }
        CVBufferSetAttachment(
            buffer, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2,
            .shouldPropagate)
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        guard let luma = CVPixelBufferGetBaseAddressOfPlane(buffer, 0),
            let chroma = CVPixelBufferGetBaseAddressOfPlane(buffer, 1)
        else { return nil }

        // Even, because two pixels share one color.
        let bar = (index * 8) % format.width
        let brightness = luma.assumingMemoryBound(to: UInt8.self)
        let colors = chroma.assumingMemoryBound(to: UInt8.self)
        for x in 0..<format.width {
            let isBar = x >= bar && x < bar + 16
            let color = isBar ? white : (x < format.width / 2 ? red : blue)
            brightness[x] = color.0
            colors[x / 2 * 2] = color.1
            colors[x / 2 * 2 + 1] = color.2
        }
        let lumaRow = CVPixelBufferGetBytesPerRowOfPlane(buffer, 0)
        for y in 1..<format.height { memcpy(luma + y * lumaRow, luma, format.width) }
        let chromaRow = CVPixelBufferGetBytesPerRowOfPlane(buffer, 1)
        for y in 1..<format.height / 2 { memcpy(chroma + y * chromaRow, chroma, format.width) }
        return buffer
    }
}
