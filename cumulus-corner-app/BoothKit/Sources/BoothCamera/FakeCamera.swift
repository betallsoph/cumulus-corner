import CoreGraphics
import CoreVideo
import Foundation
import ImageIO
import QuartzCore
import Synchronization
import UniformTypeIdentifiers

/// Plays drawn pictures: red on the left, blue on the right, with a white bar moving across.
/// The two halves make it easy to see whether a picture is flipped.
public final class FakeCamera: CameraSource {
    public static let format = CameraFormat(
        width: 1280, height: 720, minFramesPerSecond: 30, maxFramesPerSecond: 30,
        pixelFormat: "420v", supportsCenterStage: false)

    private let photosTaken = Mutex(0)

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

    /// Red on the left and blue on the right like the live picture, with one white bar for the
    /// first photo, two for the second and so on.
    public func takePhoto() async throws -> Data {
        let number = photosTaken.withLock { taken in
            taken += 1
            return taken
        }
        guard let photo = Self.photo(number) else { throw CameraError.photoFailed }
        return photo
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

    static func photo(_ number: Int) -> Data? {
        let width = 1920
        let height = 1080
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { return nil }
        context.setFillColor(CGColor(srgbRed: 1, green: 0, blue: 0, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: width / 2, height: height))
        context.setFillColor(CGColor(srgbRed: 0, green: 0, blue: 1, alpha: 1))
        context.fill(CGRect(x: width / 2, y: 0, width: width / 2, height: height))
        context.setFillColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1))
        for bar in 0..<number {
            context.fill(CGRect(x: 500 + bar * 60, y: 400, width: 30, height: 280))
        }
        let file = NSMutableData()
        guard let image = context.makeImage(),
            let writer = CGImageDestinationCreateWithData(
                file, UTType.jpeg.identifier as CFString, 1, nil)
        else { return nil }
        CGImageDestinationAddImage(writer, image, nil)
        return CGImageDestinationFinalize(writer) ? file as Data : nil
    }
}
