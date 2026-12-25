import BoothRender
import Foundation
import ImageIO
import Testing
@testable import ShaderLab

@MainActor
struct DraftNameTests {
    @Test func vietnameseNamesBecomePlainFolderNames() {
        #expect(Drafts.folderName(for: "Nắng chiều") == "NangChieu")
        #expect(Drafts.folderName(for: "đèn đỏ 2") == "DenDo2")
        #expect(Drafts.folderName(for: "../ ") == "")
    }

    @Test func aNewEffectNeverReplacesAFolder() throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        _ = try Drafts.create("Thử", in: folder)
        #expect(throws: Drafts.Problem.taken("THU")) { try Drafts.create("THỬ", in: folder) }
        #expect(throws: Drafts.Problem.emptyName) { try Drafts.create("  ", in: folder) }
    }
}

/// Skipped, and printed as skipped, only on a machine without a Metal 4 GPU.
@MainActor
@Suite(.serialized, .enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct DraftTests {
    nonisolated static let samples = ["Grade", "Grain", "Vignette"]

    @Test(arguments: samples)
    func everySampleRunsAndChangesThePicture(name: String) throws {
        let engine = try Engine()
        let effect = try engine.load(EffectFiles(folder: Drafts.folder.appending(path: name)))
        let source = try engine.picture(TestPicture.draw(width: 300, height: 200))
        let before = try #require(try source.image().dataProvider?.data as Data?)
        let result = try engine.run(effect, on: source, values: effect.info.defaults)
        let after = try #require(try result.picture.image().dataProvider?.data as Data?)
        #expect(after.count == before.count)
        #expect(after != before)
    }

    @Test func savingAFileShowsANewPictureAndAMistakeKeepsTheLastOne() async throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let files = try Drafts.create("Thử", in: folder)
        let good = try String(contentsOf: files.shader, encoding: .utf8)
        let model = LabModel(drafts: folder)
        #expect(model.pictureCount == 1)
        #expect(model.problem == nil)

        // The way most editors save: a new file takes the place of the old one.
        try good.replacing("* sliders.light", with: "* sliders.light * 0.5")
            .write(to: files.shader, atomically: true, encoding: .utf8)
        try await wait { model.pictureCount == 2 }

        // The way some editors save: into the same file.
        let picture = model.shown
        try good.replacing("color = color", with: "colour = color")
            .write(to: files.shader, atomically: false, encoding: .utf8)
        try await wait { model.problem != nil }
        #expect(model.problem?.hasPrefix("Dòng 16: ") == true)
        #expect(model.shown === picture)

        try good.write(to: files.shader, atomically: true, encoding: .utf8)
        try await wait { model.problem == nil }
        #expect(model.pictureCount == 3)

        // A new slider default does not move what is on screen, a new range does.
        let info = try String(contentsOf: files.info, encoding: .utf8)
        try info.replacing(#""max": 2, "default": 1.2"#, with: #""max": 1, "default": 0.4"#)
            .write(to: files.info, atomically: true, encoding: .utf8)
        try await wait { model.pictureCount == 4 }
        #expect(model.values == [1])
        model.resetSliders()
        #expect(model.values == [0.4])
    }

    @Test func aPhotoHeldSidewaysIsTurned() throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let file = folder.appending(path: "photo.jpg")
        let output = try #require(
            CGImageDestinationCreateWithURL(file as CFURL, "public.jpeg" as CFString, 1, nil))
        CGImageDestinationAddImage(
            output, TestPicture.draw(width: 300, height: 200),
            [kCGImagePropertyOrientation: 6] as CFDictionary)
        #expect(CGImageDestinationFinalize(output))
        let model = LabModel(drafts: folder)
        model.openPhoto(file)
        #expect(model.original?.width == 200)
        #expect(model.original?.height == 300)
    }

    private func wait(until ready: () -> Bool) async throws {
        for _ in 0..<500 where !ready() { try await Task.sleep(for: .milliseconds(10)) }
        try #require(ready())
    }
}

private func temporaryFolder() throws -> URL {
    let folder = FileManager.default.temporaryDirectory.appending(path: "ShaderLabTests-\(UUID())")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    return folder
}
