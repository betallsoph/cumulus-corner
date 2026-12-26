import CoreGraphics
import Foundation
import ImageIO
import Testing
@testable import BoothSheets

struct MovingPhotoTests {
    private func photo(red: CGFloat, blue: CGFloat, _ width: Int = 720, _ height: Int = 540)
        throws -> CGImage
    {
        let context = try #require(
            CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        context.setFillColor(CGColor(srgbRed: red, green: 0, blue: blue, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        return try #require(context.makeImage())
    }

    /// Red and blue in the middle of a picture.
    private func middle(of picture: CGImage) throws -> [UInt8] {
        let context = try #require(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        context.draw(picture, in: CGRect(x: 0, y: 0, width: 1, height: 1))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        return [bytes[0], bytes[2]]
    }

    @Test func showsEveryPhotoInOrderAndNeverStops() throws {
        // The second one stands up, as when a customer's camera changes in between.
        let file = try #require(
            try MovingPhoto.gif(of: [
                photo(red: 1, blue: 0), photo(red: 0, blue: 1, 540, 720), photo(red: 1, blue: 1),
            ]))
        #expect(file.starts(with: Data("GIF89a".utf8)))

        let gif = try #require(CGImageSourceCreateWithData(file as CFData, nil))
        #expect(CGImageSourceGetCount(gif) == 3)
        let whole = CGImageSourceCopyProperties(gif, nil) as? [CFString: Any]
        let loop = whole?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
        #expect(loop?[kCGImagePropertyGIFLoopCount] as? Int == 0)

        for (place, color) in [[255, 0], [0, 255], [255, 255]].enumerated() {
            let picture = try #require(CGImageSourceCreateImageAtIndex(gif, place, nil))
            #expect(picture.width == 720 && picture.height == 540)
            for (seen, wanted) in zip(try middle(of: picture), color) {
                #expect(abs(Int(seen) - wanted) < 12)
            }
            let facts = CGImageSourceCopyPropertiesAtIndex(gif, place, nil) as? [CFString: Any]
            let pause = facts?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
            #expect(pause?[kCGImagePropertyGIFDelayTime] as? Double == MovingPhoto.secondsPerPhoto)
        }
    }

    @Test func onePhotoDoesNotMove() throws {
        #expect(try MovingPhoto.gif(of: [photo(red: 1, blue: 0)]) == nil)
        #expect(try MovingPhoto.gif(of: []) == nil)
    }
}
