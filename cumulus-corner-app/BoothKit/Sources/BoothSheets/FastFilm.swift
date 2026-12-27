import AVFoundation
import CoreGraphics
import CoreMedia
import CoreVideo
import Foundation
import VideoToolbox

/// The whole visit in a few seconds: one picture for every half second in front of the mirror,
/// played fifteen times as fast.
public enum FastFilm {
    /// How often a picture is kept.
    public static let pause = Duration.milliseconds(500)
    static let picturesPerSecond: CMTimeScale = 30
    /// Large enough for a phone.
    static let longestSide = 1280.0
    /// One second. Anything shorter is no film.
    public static let fewestPictures = 30
    private static let bitsPerSecond = 8_000_000

    /// A camera picture the way everything else here takes it.
    public static func image(of picture: CVPixelBuffer) throws -> CGImage {
        var image: CGImage?
        VTCreateCGImageFromCVPixelBuffer(picture, options: nil, imageOut: &image)
        guard let image else { throw SheetError.cannotRead }
        return image
    }

    /// One picture of the film as a JPEG, cut to this shape (width divided by height).
    public static func picture(_ image: CGImage, shape: Double) throws -> Data {
        // Even, because the film keeps one color for two pixels.
        let across = min(longestSide, longestSide * shape)
        let (width, height) = (Int(across / 2) * 2, Int(across / shape / 2) * 2)
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { throw SheetError.cannotDraw }
        let whole = CGRect(x: 0, y: 0, width: width, height: height)
        let scale = max(
            whole.width / CGFloat(image.width), whole.height / CGFloat(image.height))
        context.interpolationQuality = .high
        context.draw(
            image,
            in: whole.insetBy(
                dx: (whole.width - CGFloat(image.width) * scale) / 2,
                dy: (whole.height - CGFloat(image.height) * scale) / 2))
        guard let cut = context.makeImage() else { throw SheetError.cannotDraw }
        return try DigitalPhoto.jpeg(cut, quality: 0.85)
    }

    /// Puts the pictures one after the other into an MP4 that every phone plays. All of them have
    /// the size of the first one, and one that does not open is left out.
    public static func mp4(of pictures: [URL], to file: URL) async throws {
        guard let first = pictures.lazy.compactMap(read).first else { throw SheetError.cannotRead }
        let size = CVImageSize(width: first.width / 2 * 2, height: first.height / 2 * 2)
        let writer = try AVAssetWriter(url: file, fileType: .mp4)
        // A phone can begin before the whole file is there.
        writer.shouldOptimizeForNetworkUse = true
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings(size))
        let attributes = CVPixelBufferCreationAttributes(
            pixelFormatType: CVPixelFormatType(rawValue: kCVPixelFormatType_32BGRA), size: size,
            compatibility: .cgBitmapContext)
        let receiver = writer.inputPixelBufferReceiver(
            for: input, pixelBufferAttributes: attributes)
        try writer.start()
        writer.startSession(atSourceTime: .zero)
        var count: CMTimeValue = 0
        for place in pictures {
            try Task.checkCancellation()
            guard let picture = read(place) else { continue }
            try await receiver.append(
                buffer(picture, attributes),
                with: CMTime(value: count, timescale: picturesPerSecond))
            count += 1
        }
        receiver.finish()
        await writer.finishWriting()
        guard writer.status == .completed else { throw writer.error ?? SheetError.cannotDraw }
    }

    private static func settings(_ size: CVImageSize) -> [String: Any] {
        [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: size.width,
            AVVideoHeightKey: size.height,
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: bitsPerSecond,
                AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
            ],
            AVVideoColorPropertiesKey: [
                AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
            ],
        ]
    }

    private static func read(_ place: URL) -> CGImage? {
        (try? Data(contentsOf: place)).flatMap {
            PhotoReader.read($0, longestSide: Int(longestSide))
        }
    }

    private static func buffer(
        _ picture: CGImage, _ attributes: CVPixelBufferCreationAttributes
    ) throws -> CVReadOnlyPixelBuffer {
        let buffer = try CVMutablePixelBuffer(attributes)
        try buffer.withUnsafeBuffer { memory in
            CVPixelBufferLockBaseAddress(memory, [])
            defer { CVPixelBufferUnlockBaseAddress(memory, []) }
            let (width, height) = (CVPixelBufferGetWidth(memory), CVPixelBufferGetHeight(memory))
            // Not `itur_709`: players read the film with the curve of Core Media, and with the other
            // one everything between black and white comes out too bright.
            guard let space = CGColorSpace(name: CGColorSpace.coreMedia709),
                let context = CGContext(
                    data: CVPixelBufferGetBaseAddress(memory), width: width, height: height,
                    bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(memory),
                    space: space,
                    bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue
                        | CGBitmapInfo.byteOrder32Little.rawValue)
            else { throw SheetError.cannotDraw }
            context.draw(picture, in: CGRect(x: 0, y: 0, width: width, height: height))
        }
        return CVReadOnlyPixelBuffer(buffer)
    }
}
