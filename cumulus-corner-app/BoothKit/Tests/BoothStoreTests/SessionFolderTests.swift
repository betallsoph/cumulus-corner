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
