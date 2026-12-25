import BoothCore
import CoreGraphics
import Testing
import Vision
@testable import BoothSheets

struct QRCodeTests {
    /// As long as a real one: a host and the 22 characters of a visit.
    private static let link = "https://anh.cumuluscorner.example/s/AbCdEfGhIjKlMnOpQrStU_"

    private func read(_ picture: CGImage) async throws -> [String] {
        var request = DetectBarcodesRequest()
        request.symbologies = [.qr]
        return try await request.perform(on: picture).compactMap(\.payloadString)
    }

    /// Columns and rows with something black in them.
    private func blackArea(of picture: CGImage) throws -> (width: Int, height: Int) {
        let context = try #require(
            CGContext(
                data: nil, width: picture.width, height: picture.height, bitsPerComponent: 8,
                bytesPerRow: picture.width, space: CGColorSpaceCreateDeviceGray(),
                bitmapInfo: CGImageAlphaInfo.none.rawValue))
        context.draw(
            picture, in: CGRect(x: 0, y: 0, width: picture.width, height: picture.height))
        let pixels = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        // Only black and white: gray would mean blurred edges.
        let count = picture.width * picture.height
        #expect((0..<count).allSatisfy { pixels[$0] < 5 || pixels[$0] > 250 })
        let black = (0..<count).filter { pixels[$0] < 128 }
        return (
            try length(of: black.map { $0 % picture.width }),
            try length(of: black.map { $0 / picture.width })
        )
    }

    private func length(of places: [Int]) throws -> Int {
        let first = try #require(places.min())
        let last = try #require(places.max())
        return last - first + 1
    }

    @Test func everyFrameHasRoomForTheCodeOnEveryPieceOfPaper() throws {
        for layout in try SheetLayouts.all() {
            #expect(layout.codes?.count == layout.cuts.count + 1, "\(layout.id)")
        }
    }

    @Test func theCodeReadsBackFromTheFinishedSheet() async throws {
        let code = try QRCode(Self.link)
        for layout in try SheetLayouts.all() {
            let sheet = try SheetComposer.compose(layout, photos: [], code: code)
            #expect(try await read(sheet) == layout.codes!.map { _ in Self.link }, "\(layout.id)")
            #expect(try await read(SheetComposer.forPrinter(sheet)).first == Self.link)

            for place in layout.codes! {
                let part = try #require(
                    sheet.cropping(
                        to: CGRect(x: place.x, y: place.y, width: place.size, height: place.size)))
                let (width, height) = try blackArea(of: part)
                // 300 pixels per inch, so 15 mm are 177.2 pixels.
                #expect(width == height && width >= 178)
                // The white edge is at least four squares wide on every side.
                #expect((place.size - width) / 2 >= 4 * width / code.size)
            }
        }
    }

    @Test func withoutACodeThePlaceStaysWhite() async throws {
        let layout = try #require(try SheetLayouts.all().first)
        let sheet = try SheetComposer.compose(layout, photos: [])
        #expect(try await read(sheet).isEmpty)
    }

    @Test func theCodeOnTheScreenIsTheSame() async throws {
        let picture = try #require(try QRCode(Self.link).picture())
        #expect(try await read(picture) == [Self.link])
    }

    @Test func aLongBankCodeReadsBackToo() async throws {
        let bank =
            "00020101021238570010A00000072701270006970422011312345678901230208QRIBFTTA5303704"
            + "5405400005802VN62120808DL1-M0016304ABCD"
        let picture = try #require(try QRCode(bank).picture())
        #expect(try await read(picture) == [bank])
    }

    @Test func aCodeOverAPhotoOrACutIsRefused() throws {
        let changes: [(inout SheetLayout) -> Void] = [
            { $0.codes?[0].y = 1300 },
            { $0.codes?[0].x = 470 },
            { $0.codes?[0].x = 10 },
            { $0.codes?[0].size = 150 },
            { $0.codes?.removeLast() },
        ]
        for change in changes {
            var layout = try #require(try SheetLayouts.all().first)
            #expect(layout.isUsable)
            change(&layout)
            #expect(!layout.isUsable)
        }
    }

    @Test func aFrameWithoutAPlaceForTheCodeIsFine() throws {
        var layout = try #require(try SheetLayouts.all().first)
        layout.codes = nil
        #expect(layout.isUsable)
        _ = try SheetComposer.compose(layout, photos: [], code: QRCode(Self.link))
    }
}
