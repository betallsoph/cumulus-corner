import CoreGraphics
import Foundation
import ImageIO
import Testing
import UniformTypeIdentifiers
@testable import BoothScenes

struct SceneCatalogTests {
    private let folder = FileManager.default.temporaryDirectory.appending(
        path: "Scenes-\(UUID())", directoryHint: .isDirectory)

    private func save(_ name: String, width: Int = 1200, height: Int = 800) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let picture = try #require(PaintedScene.night.picture(width: width, height: height))
        let writer = try #require(
            CGImageDestinationCreateWithURL(
                folder.appending(path: name) as CFURL, UTType.jpeg.identifier as CFString, 1, nil))
        CGImageDestinationAddImage(writer, picture, nil)
        #expect(CGImageDestinationFinalize(writer))
    }

    @Test func withoutPicturesThereAreThreePaintedOnes() throws {
        let catalog = SceneCatalog(folder: folder)
        let tiles = catalog.tiles()
        #expect(tiles.map(\.scene.id) == ["painted-morning", "painted-evening", "painted-night"])
        #expect(Set(tiles.map(\.scene.vi)).count == 3)
        for tile in tiles {
            #expect(tile.picture.width == 480)
            #expect(try #require(catalog.picture(of: tile.scene.id)).width == 2700)
        }
    }

    @Test func aPictureInTheFolderIsAScene() throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        try save("10 Hồ.jpg", width: 800, height: 1200)
        try save("2 Đồi chè - Tea hill.jpg", width: 4200, height: 2800)
        try Data("not a picture".utf8).write(to: folder.appending(path: "notes.txt"))
        try Data().write(to: folder.appending(path: ".DS_Store"))

        let catalog = SceneCatalog(folder: folder)
        let scenes = catalog.tiles().map(\.scene)
        #expect(scenes.map(\.vi) == ["2 Đồi chè", "10 Hồ"])
        #expect(scenes.map(\.en) == ["Tea hill", "10 Hồ"])
        #expect(try #require(catalog.picture(of: scenes[0].id)).width == 3840)
        #expect(try #require(catalog.picture(of: scenes[1].id)).height == 1200)
        #expect(catalog.picture(of: "gone.jpg") == nil)
    }
}
