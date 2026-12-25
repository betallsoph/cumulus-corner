import CoreGraphics
import Foundation
import ImageIO
import Testing
import UniformTypeIdentifiers
@testable import BoothSheets

struct DigitalPhotoTests {
    private func canvas(_ width: Int, _ height: Int) throws -> CGContext {
        try #require(
            CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
    }

    /// Red on the left, blue on the right, held sideways by the camera and taken in Đà Lạt.
    private func photo(_ type: UTType) throws -> Data {
        let context = try canvas(800, 600)
        context.setFillColor(CGColor(srgbRed: 1, green: 0, blue: 0, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: 400, height: 600))
        context.setFillColor(CGColor(srgbRed: 0, green: 0, blue: 1, alpha: 1))
        context.fill(CGRect(x: 400, y: 0, width: 400, height: 600))
        let place: [CFString: Any] = [
            kCGImagePropertyGPSLatitude: 11.94, kCGImagePropertyGPSLatitudeRef: "N",
            kCGImagePropertyGPSLongitude: 108.45, kCGImagePropertyGPSLongitudeRef: "E",
        ]
        let facts: [CFString: Any] = [
            kCGImagePropertyOrientation: 6, kCGImagePropertyGPSDictionary: place,
        ]
        let file = NSMutableData()
        let writer = try #require(
            CGImageDestinationCreateWithData(file, type.identifier as CFString, 1, nil))
        CGImageDestinationAddImage(writer, try #require(context.makeImage()), facts as CFDictionary)
        try #require(CGImageDestinationFinalize(writer))
        return file as Data
    }

    private func facts(_ file: Data) throws -> [CFString: Any] {
        let source = try #require(CGImageSourceCreateWithData(file as CFData, nil))
        return try #require(CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any])
    }

    @Test(arguments: [UTType.heic, UTType.jpeg])
    func becomesAnUprightJpegWithoutThePlace(type: UTType) throws {
        let original = try photo(type)
        #expect(try facts(original)[kCGImagePropertyGPSDictionary] != nil)

        let copy = try DigitalPhoto.jpeg(from: original)
        #expect(copy.starts(with: [0xFF, 0xD8]))
        let found = try facts(copy)
        #expect(found[kCGImagePropertyGPSDictionary] == nil)
        #expect((found[kCGImagePropertyOrientation] as? Int ?? 1) == 1)
        #expect(found[kCGImagePropertyPixelWidth] as? Int == 600)
        #expect(found[kCGImagePropertyPixelHeight] as? Int == 800)

        // Orientation 6 means: turn it clockwise. What was left is on top now.
        let image = try #require(PhotoReader.read(copy, longestSide: 800))
        let context = try canvas(600, 800)
        context.draw(image, in: CGRect(x: 0, y: 0, width: 600, height: 800))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        let top = (100 * 600 + 300) * 4
        let bottom = (700 * 600 + 300) * 4
        #expect(bytes[top] > 230 && bytes[top + 2] < 25)
        #expect(bytes[bottom] < 25 && bytes[bottom + 2] > 230)
    }

    @Test func aBrokenPhotoIsAnError() {
        #expect(throws: SheetError.cannotRead) { try DigitalPhoto.jpeg(from: Data([1, 2, 3])) }
    }
}
