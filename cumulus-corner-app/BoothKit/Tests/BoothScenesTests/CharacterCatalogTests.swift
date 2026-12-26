import CoreGraphics
import Foundation
import ImageIO
import Testing
import UniformTypeIdentifiers
@testable import BoothScenes

/// How solid a picture is at a place from 0 to 1, counted from the top left: 0 is clear.
private func solid(_ picture: CGImage, _ x: Double, _ y: Double) throws -> Double {
    let context = try #require(CGContext.clear(width: 1, height: 1))
    let size = CGSize(width: picture.width, height: picture.height)
    context.draw(
        picture,
        in: CGRect(
            x: -x * size.width, y: -(1 - y) * size.height, width: size.width, height: size.height))
    let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
    return Double(bytes[3]) / 255
}

private func flat(_ width: Int, _ height: Int) throws -> CGImage {
    let context = try #require(CGContext.clear(width: width, height: height))
    context.setFillColor(CGColor.hex(0x336699))
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    return try #require(context.makeImage())
}

struct CharacterCatalogTests {
    private let folder = FileManager.default.temporaryDirectory.appending(
        path: "Characters-\(UUID())", directoryHint: .isDirectory)

    private func save(_ name: String, _ files: [String]) throws {
        let place = folder.appending(path: name, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
        for file in files {
            let writer = try #require(
                CGImageDestinationCreateWithURL(
                    place.appending(path: file) as CFURL, UTType.png.identifier as CFString, 1, nil))
            CGImageDestinationAddImage(writer, try flat(500, 600), nil)
            #expect(CGImageDestinationFinalize(writer))
        }
    }

    @Test func withoutPicturesThereAreTwoDrawnOnes() throws {
        let catalog = CharacterCatalog(folder: folder)
        let tiles = catalog.tiles()
        #expect(tiles.map(\.character.id) == ["drawn-bear", "drawn-cow"])
        for tile in tiles {
            #expect(tile.picture.height == 360)
            let parts = try #require(catalog.parts(of: tile.character.id))
            let arm = try #require(parts.arm)
            #expect(parts.body.height == 2400 && arm.height == 2400 && arm.width == parts.body.width)
            #expect(try solid(parts.body, 0.02, 0.05) == 0, "around the character it is clear")
        }
    }

    @Test func aFolderWithPicturesIsACharacter() throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        try save("2 Bò - Cow", ["body.png", "arm.png"])
        try save("10 Thỏ", ["body.png"])
        try save("3 Quên hình", ["arm.png"])
        let catalog = CharacterCatalog(folder: folder)
        let characters = catalog.tiles().map(\.character)
        #expect(characters.map(\.vi) == ["2 Bò", "10 Thỏ"])
        #expect(characters.map(\.en) == ["Cow", "10 Thỏ"])
        #expect(catalog.parts(of: characters[0].id)?.arm != nil)
        #expect(catalog.parts(of: characters[1].id)?.arm == nil)
        #expect(catalog.parts(of: "gone") == nil)
    }
}

struct StagePictureTests {
    private func bear() throws -> CharacterCatalog.Parts {
        try #require(CharacterCatalog(folder: URL(filePath: "/gone")).parts(of: "drawn-bear"))
    }

    @Test(arguments: [4.0 / 3, 1.5, 0.75])
    func theCharacterStandsAtTheRightEdge(shape: Double) throws {
        let stage = try #require(
            StagePicture(scene: nil, character: try bear(), shape: shape))
        let (behind, front) = (stage.behind, try #require(stage.front))
        #expect(abs(Double(behind.width) / Double(behind.height) - shape) < 0.01)
        #expect(front.width == behind.width && front.height == behind.height)
        // The middle of the body, counted in heights from the right edge.
        let middle = 1 - 0.4 / shape
        #expect(try solid(behind, middle, 0.75) == 1)
        #expect(try solid(behind, 0.01, 0.05) == 0, "the booth's own backdrop stays")
        #expect(try solid(front, 0.01, 0.05) == 0)
    }

    @Test func aSceneFillsThePhotoBehindTheCharacter() throws {
        let stage = try #require(
            StagePicture(scene: try flat(900, 900), character: try bear(), shape: 1.5))
        for (x, y) in [(0.01, 0.01), (0.99, 0.01), (0.01, 0.99), (0.5, 0.5)] {
            #expect(try solid(stage.behind, x, y) == 1, "\(x), \(y)")
        }
    }

    @Test func aSceneAloneStaysAsItIs() throws {
        let scene = try flat(900, 600)
        let stage = try #require(StagePicture(scene: scene, character: nil, shape: 1.5))
        #expect(stage.behind === scene && stage.front == nil)
    }

    /// For customers who only want smooth skin.
    @Test func withNothingEverythingIsClear() throws {
        let stage = try #require(StagePicture(scene: nil, character: nil, shape: 1.5))
        #expect(stage.front == nil && stage.behind.width == 2700)
        #expect(try solid(stage.behind, 0.5, 0.5) == 0)
    }
}
