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

    @Test func aSliderOfAnotherEffectIsHarmless() throws {
        let model = LabModel(drafts: Drafts.folder)
        model.choose(EffectFiles(folder: Drafts.folder.appending(path: "Grade")))
        let fade = try #require(model.info?.sliders.last)
        model.setValue(0.3, of: fade)
        #expect(model.value(of: fade) == 0.3)
        model.choose(EffectFiles(folder: Drafts.folder.appending(path: "Grain")))
        #expect(model.value(of: fade) == fade.default)
        let values = model.values
        model.setValue(0.2, of: fade)
        #expect(model.values == values)
    }

    @Test func slidersAreRememberedForEveryEffect() throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let first = try Drafts.create("First", in: folder)
        let second = try Drafts.create("Second", in: folder)
        let model = LabModel(drafts: folder)
        model.choose(first)
        model.setValue(0.5, of: try #require(model.info?.sliders.first))
        model.choose(second)
        #expect(model.values == [1.2])
        model.setValue(1.5, of: try #require(model.info?.sliders.first))

        model.choose(first)
        #expect(model.values == [0.5])
        let text = try String(contentsOf: first.shader, encoding: .utf8)
        try (text + "\n").write(to: first.shader, atomically: true, encoding: .utf8)
        model.filesChanged()
        #expect(model.values == [0.5])
        model.resetSliders()
        #expect(model.values == [1.2])

        model.choose(second)
        #expect(model.values == [1.5])
        model.choose(first)
        #expect(model.values == [1.2])
    }

    @Test func aNameProblemCanBeClearedButAFileProblemStays() throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let files = try Drafts.create("Thử", in: folder)
        let model = LabModel(drafts: folder)
        model.createEffect(named: "")
        #expect(model.problem == "Tên phải có chữ hoặc số.")
        model.clearOtherProblem()
        #expect(model.problem == nil)

        try "nonsense".write(to: files.shader, atomically: true, encoding: .utf8)
        model.filesChanged()
        model.clearOtherProblem()
        #expect(model.problem != nil)
    }

    @Test func aFileProblemStaysWhileSlidersMoveAndPhotosChange() throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let files = try Drafts.create("Thử", in: folder)
        let good = try String(contentsOf: files.shader, encoding: .utf8)
        let model = LabModel(drafts: folder)
        let light = try #require(model.info?.sliders.first)

        try "nonsense".write(to: files.shader, atomically: true, encoding: .utf8)
        model.filesChanged()
        let problem = try #require(model.problem)
        let count = model.pictureCount
        model.setValue(0.5, of: light)
        model.showTestPicture()
        #expect(model.pictureCount == count + 2)
        #expect(model.problem == problem)

        // A photo problem is shown next to it and goes away with the next picture.
        model.openPhoto(files.info)
        #expect(model.problem == problem + "\n" + LabText.badPhoto)
        model.setValue(0.6, of: light)
        #expect(model.problem == problem)

        try good.write(to: files.shader, atomically: true, encoding: .utf8)
        model.filesChanged()
        #expect(model.problem == nil)
    }

    @Test func anEffectThatDoesNotLoadShowsTheOriginalAndNoTime() throws {
        let folder = try temporaryFolder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let good = try Drafts.create("Good", in: folder)
        let broken = try Drafts.create("Broken", in: folder)
        try "nonsense".write(to: broken.shader, atomically: true, encoding: .utf8)
        let model = LabModel(drafts: folder)
        model.choose(good)
        #expect(model.shown != nil)
        #expect(model.gpuMilliseconds != nil)

        model.choose(broken)
        #expect(model.problem != nil)
        #expect(model.shown == nil)
        #expect(model.gpuMilliseconds == nil)
        #expect(model.original != nil)

        model.choose(good)
        #expect(model.problem == nil)
        #expect(model.shown != nil)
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
