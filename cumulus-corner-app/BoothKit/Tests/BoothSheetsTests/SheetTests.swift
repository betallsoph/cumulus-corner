import BoothCore
import CoreGraphics
import Foundation
import ImageIO
import Testing
@testable import BoothSheets

struct SheetTests {
    /// One flat color, to see where a photo ended up.
    private func photo(_ width: Int, _ height: Int, red: CGFloat, blue: CGFloat) throws -> CGImage {
        let context = try #require(canvas(width, height))
        context.setFillColor(CGColor(srgbRed: red, green: 0, blue: blue, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        return try #require(context.makeImage())
    }

    private func canvas(_ width: Int, _ height: Int) -> CGContext? {
        CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
    }

    /// Red, green and blue at a place counted from the top left corner.
    private func color(_ image: CGImage, _ x: Int, _ y: Int) throws -> [UInt8] {
        let context = try #require(canvas(1, 1))
        context.interpolationQuality = .none
        context.draw(
            image,
            in: CGRect(x: -x, y: y - image.height + 1, width: image.width, height: image.height))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        return [bytes[0], bytes[1], bytes[2]]
    }

    @Test func everyFrameInTheAppCanBeUsed() throws {
        let layouts = try SheetLayouts.all()
        #expect(layouts.map(\.id) == ["temporary-strip", "temporary-large"])
        #expect(layouts.map(\.photoCount) == [4, 1])
    }

    @Test func aNewerFileFormatIsAClearError() {
        #expect(throws: SheetError.unknownFormat(2)) {
            try SheetLayouts.read(Data(#"{ "format": 2 }"#.utf8))
        }
    }

    @Test func aPhotoOutsideTheSheetIsRefused() throws {
        var layout = try #require(try SheetLayouts.all().first)
        layout.boxes[0].x = 800
        let json = try JSONEncoder().encode(layout)
        #expect(throws: SheetError.badLayout("temporary-strip")) { try SheetLayouts.read(json) }
    }

    @Test func photosLandInTheirPlacesOnBothStrips() throws {
        let layout = try #require(try SheetLayouts.all().first)
        let red = try photo(1920, 1080, red: 1, blue: 0)
        let blue = try photo(1000, 2000, red: 0, blue: 1)
        let sheet = try SheetComposer.compose(layout, photos: [red, blue])

        #expect(sheet.width == 1200 && sheet.height == 1800)
        for box in layout.boxes {
            let wanted: [UInt8] = [[255, 0, 0], [0, 0, 255], [230, 230, 230], [230, 230, 230]][box.photo]
            for (x, y) in [
                (box.x + 2, box.y + 2), (box.x + box.width - 3, box.y + box.height - 3),
            ] {
                let found = try color(sheet, x, y)
                #expect(zip(found, wanted).allSatisfy { abs(Int($0) - Int($1)) <= 2 })
            }
        }
        #expect(try color(sheet, 20, 900) == [255, 255, 255])
        #expect(try color(sheet, 100, 1750) == [255, 255, 255])
        #expect(try color(sheet, 600, 5)[0] < 200)
        #expect(try color(sheet, 600, 900) == [255, 255, 255])
    }

    @Test func thePrintIsNotFlipped() throws {
        let layout = try #require(try SheetLayouts.all().last)
        let context = try #require(canvas(1500, 1000))
        context.setFillColor(CGColor(srgbRed: 1, green: 0, blue: 0, alpha: 1))
        context.fill(CGRect(x: 0, y: 500, width: 750, height: 500))
        let photo = try #require(context.makeImage())
        let sheet = try SheetComposer.compose(layout, photos: [photo])
        // Red is the top left quarter of the photo, the rest is black.
        let box = layout.boxes[0]
        let (left, right) = (box.x + 50, box.x + box.width - 50)
        let (top, bottom) = (box.y + 50, box.y + box.height - 50)
        let isRed: ([UInt8]) -> Bool = { $0[0] > 250 && $0[1] < 5 && $0[2] < 5 }
        #expect(isRed(try color(sheet, left, top)))
        #expect(try color(sheet, right, top)[0] < 5)
        #expect(try color(sheet, left, bottom)[0] < 5)

        // Standing up for the printer: the left edge is on top now, the top edge on the right.
        let turned = try SheetComposer.forPrinter(sheet)
        #expect(turned.width == 1200 && turned.height == 1800)
        #expect(isRed(try color(turned, 1200 - top - 1, left)))
        #expect(try color(turned, 1200 - top - 1, right)[0] < 5)
        #expect(try color(turned, 1200 - bottom - 1, left)[0] < 5)
        #expect(try color(turned, 5, 5) == [255, 255, 255])
    }

    @Test func cropsTheMiddle() {
        #expect(
            SheetComposer.crop(width: 1920, height: 1080, to: 4.0 / 3)
                == CGRect(x: 240, y: 0, width: 1440, height: 1080))
        #expect(
            SheetComposer.crop(width: 1000, height: 2000, to: 1)
                == CGRect(x: 0, y: 500, width: 1000, height: 1000))
    }

    @Test func thePrintFileSaysThreeHundredPerInch() throws {
        let layout = try #require(try SheetLayouts.all().first)
        let file = try SheetComposer.png(SheetComposer.compose(layout, photos: []))
        let source = try #require(CGImageSourceCreateWithData(file as CFData, nil))
        let facts = try #require(
            CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any])
        let dpi = try #require(facts[kCGImagePropertyDPIWidth as String] as? Double)
        #expect(abs(dpi - 300) < 0.5)
        #expect(facts[kCGImagePropertyPixelWidth as String] as? Int == 1200)
    }

    @Test func readsAPhotoFileAtTheWantedSize() throws {
        let file = try SheetComposer.png(photo(1000, 500, red: 1, blue: 0))
        let small = try #require(PhotoReader.read(file, longestSide: 200))
        #expect(small.width == 200 && small.height == 100)
        #expect(PhotoReader.read(Data([1, 2, 3]), longestSide: 200) == nil)
        #expect(PhotoReader.size(of: file) == CGSize(width: 1000, height: 500))
        #expect(PhotoReader.size(of: Data([1, 2, 3])) == nil)
    }
}
