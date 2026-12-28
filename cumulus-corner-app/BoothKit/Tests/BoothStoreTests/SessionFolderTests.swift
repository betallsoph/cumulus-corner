import BoothStore
import Foundation
import Testing

struct SessionFolderTests {
    @Test func keepsThePhotosAndTheLastSheet() throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let first = try SessionFolder.create(in: root)
        let second = try SessionFolder.create(in: root)
        #expect(first != second)

        let jpeg = Data([0xFF, 0xD8, 1])
        try first.savePhoto(jpeg, number: 1)
        try first.savePhoto(Data([0, 0, 2]), number: 2)
        try first.saveSheet(Data([3]))
        try first.saveSheet(Data([4]))
        let names = try FileManager.default.contentsOfDirectory(atPath: first.url.path).sorted()
        #expect(names == ["photo-1.jpg", "photo-2.heic", "sheet-1.png"])
        #expect(try Data(contentsOf: first.url.appending(path: "photo-1.jpg")) == jpeg)
        #expect(try Data(contentsOf: first.url.appending(path: "sheet-1.png")) == Data([4]))
    }

    /// These are the ones the customers download.
    @Test func aPhotoWithASceneGoesBeforeItsOriginal() throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let folder = try SessionFolder.create(in: root)
        for number in 1...10 { try folder.savePhoto(Data([0, 0]), number: number) }
        try folder.saveScenePhoto(Data([1]), number: 2)
        try folder.saveScenePhoto(Data([1]), number: 10)
        try folder.saveSheet(Data([3]))

        let photos = try folder.photos()
        #expect(photos.count == 10)
        #expect(Array(photos.prefix(3)) == ["photo-1.heic", "photo-2-scene.jpg", "photo-3.heic"])
        #expect(photos.last == "photo-10-scene.jpg")
        #expect(photos.compactMap { SessionFolder.number(ofPhoto: $0) } == Array(1...10))
        #expect(SessionFolder.number(ofPhoto: "sheet-1.png") == nil)
    }

    @Test func aPhotoThatCannotBeUsedMakesPlaceForTheNext() throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let folder = try SessionFolder.create(in: root)
        for number in 1...3 { try folder.savePhoto(Data([0, 0]), number: number) }
        try folder.saveScenePhoto(Data([1]), number: 3)
        try folder.setAside(photosAfter: 3)
        #expect(!folder.has("aside"))
        try folder.setAside(photosAfter: 2)
        #expect(try folder.photos() == ["photo-1.heic", "photo-2.heic"])
        #expect(folder.has("aside/photo-3.heic") && folder.has("aside/photo-3-scene.jpg"))
    }

    @Test func theSpareSheetTakesThePlaceOfTheUnpaidOne() throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let folder = try SessionFolder.create(in: root)
        for number in 1...4 { try folder.savePhoto(Data([0, 0]), number: number) }
        try folder.saveSheet(Data([1]))
        try folder.savePrinterSheet(Data([2]))
        try folder.saveSpareSheet(Data([3]))
        try folder.saveSparePrinterSheet(Data([4]))
        #expect(try folder.read(SessionFolder.sheet) == Data([1]))
        #expect(try folder.read(folder.sheetForPrinter) == Data([2]))

        // Twice, as after a crash in the middle.
        for _ in 1...2 {
            try folder.useSpareSheet()
            try folder.setAside(photos: [3])
            #expect(try folder.read(SessionFolder.sheet) == Data([3]))
            #expect(try folder.read(folder.sheetForPrinter) == Data([4]))
            #expect(try folder.photos() == ["photo-1.heic", "photo-2.heic", "photo-4.heic"])
        }
        #expect(folder.has("aside/photo-3.heic"))
    }

    @Test func theFilmLeavesOnlyItselfBehind() throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let folder = try SessionFolder.create(in: root)
        #expect(folder.filmPictures().isEmpty)
        for number in [2, 10, 1] { try folder.saveFilmPicture(Data([0xFF]), number: number) }
        #expect(
            folder.filmPictures().map(\.lastPathComponent)
                == ["000001.jpg", "000002.jpg", "000010.jpg"])
        #expect(try folder.photos().isEmpty)

        try Data([7]).write(to: folder.filmDraft)
        #expect(folder.filmPictures().count == 3)
        try folder.keepFilm(as: "video-1.mp4")
        folder.removeFilmPictures()
        #expect(try folder.read("digital/video-1.mp4") == Data([7]))
        #expect(!folder.has("film") && folder.filmPictures().isEmpty)
    }

    @Test func theNameIsTheTime() throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let time = try #require(
            Calendar(identifier: .gregorian).date(
                from: DateComponents(year: 2026, month: 12, day: 5, hour: 19, minute: 3, second: 7)))
        let folder = try SessionFolder.create(in: root, at: time)
        #expect(folder.url.lastPathComponent.hasPrefix("2026-12-05_19-03-07_"))
    }
}
