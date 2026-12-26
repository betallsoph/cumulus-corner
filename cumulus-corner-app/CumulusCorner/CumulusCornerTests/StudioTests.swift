import AppKit
import BoothCore
import BoothRender
import BoothScenes
import BoothScreens
import BoothSheets
import BoothStore
import CoreGraphics
import Foundation
import ImageIO
import SwiftUI
import Testing
@testable import CumulusCorner

@MainActor
struct StudioTests {
    private let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)

    private func names(in folder: URL) throws -> [String] {
        try FileManager.default.contentsOfDirectory(atPath: folder.path).sorted()
    }

    @Test func takesPhotosAndSavesTheFullSheet() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let flow = FlowModel(layouts: try SheetLayouts.all(), countdownSeconds: 0)
        let studio = Studio(flow: flow, usesFakeCamera: true, root: root)
        flow.jump(to: .shoot)
        let camera = Task { await studio.runCamera() }
        defer { camera.cancel() }
        while flow.choices.shoot.count < 4 {
            flow.startShot()
            await studio.shoot()
            await Task.yield()
        }
        #expect(studio.pictures.photos.count == 4)
        flow.goForward()
        #expect(flow.step == .select)

        flow.togglePhoto(2)
        await studio.drawSheet()
        #expect(studio.pictures.sheet?.width == 1200)
        let folder = try #require(studio.folder?.url)
        #expect(try names(in: folder) == ["photo-1.jpg", "photo-2.jpg", "photo-3.jpg", "photo-4.jpg"])

        for number in [4, 1, 3] { flow.togglePhoto(number) }
        await studio.drawSheet()
        let file = try Data(contentsOf: folder.appending(path: "sheet-1.png"))
        let source = try #require(CGImageSourceCreateWithData(file as CFData, nil))
        #expect(CGImageSourceCreateImageAtIndex(source, 0, nil)?.height == 1800)

        studio.clear()
        #expect(studio.pictures.photos.isEmpty && studio.pictures.sheet == nil)
        #expect(studio.folder == nil)
        #expect(try names(in: folder).count == 5)
    }

    /// The clock may start the next photo right after the last one, before the windows are drawn
    /// again.
    @Test func theBoothShootsByItselfWithoutStopping() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let flow = FlowModel(layouts: try SheetLayouts.all(), countdownSeconds: 0)
        let studio = Studio(flow: flow, usesFakeCamera: true, root: root)
        flow.jump(to: .shoot)
        let window = NSWindow(
            contentRect: CGRect(x: 0, y: 0, width: 100, height: 100), styleMask: [.titled],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = NSHostingView(
            rootView: Color.clear.modifier(CameraTasks(studio: studio)))
        window.orderBack(nil)
        defer { window.close() }

        let end = ContinuousClock.now + .seconds(60)
        while flow.step == .shoot && .now < end {
            flow.tick()
            await Task.yield()
        }
        #expect(flow.step == .select && flow.choices.shoot.count == Shooting.samplePoses)
        #expect(studio.pictures.photos.count == Shooting.samplePoses)
    }

    /// One photo in front of a scene, from an empty folder of scenes.
    private func shootOnce(scene: String) async throws -> (studio: Studio, files: [String]) {
        let flow = FlowModel(layouts: try SheetLayouts.all(), countdownSeconds: 0)
        let studio = Studio(
            flow: flow, usesFakeCamera: true,
            scenes: SceneCatalog(folder: root.appending(path: "none")), root: root)
        await studio.loadScenes()
        flow.scenes.append(BackgroundScene(id: "gone.jpg", vi: "Mất", en: "Gone"))
        flow.jump(to: .background)
        flow.choices.background.sceneID = scene
        flow.jump(to: .shoot)
        let camera = Task { await studio.runCamera() }
        defer { camera.cancel() }
        while flow.choices.shoot.count < 1 {
            flow.startShot()
            await studio.shoot()
            await Task.yield()
        }
        return (studio, try names(in: #require(studio.folder?.url)))
    }

    @Test(.enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
    func theSceneIsInThePhotoAndTheOriginalIsKept() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let (studio, files) = try await shootOnce(scene: "painted-night")
        #expect(files == ["photo-1-scene.jpg", "photo-1.jpg"])
        #expect(try studio.folder?.photos() == ["photo-1-scene.jpg"])
        // The shape of the first frame, not the camera's.
        let photo = try #require(studio.pictures.photos.first)
        let shape = try #require(studio.flow.layout?.photoShape)
        #expect(abs(Double(photo.width) / Double(photo.height) - shape) < 0.02)
    }

    /// A character without a scene, and smooth skin: the camera's own room stays behind them.
    @Test(.enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
    func theCharacterStandsInThePhoto() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let flow = FlowModel(layouts: try SheetLayouts.all(), countdownSeconds: 0)
        let studio = Studio(
            flow: flow, usesFakeCamera: true,
            cast: CharacterCatalog(folder: root.appending(path: "none")), root: root)
        await studio.loadScenes()
        #expect(flow.characters.map(\.id) == ["drawn-bear", "drawn-cow"])
        #expect(Set(studio.pictures.characters.keys) == ["drawn-bear", "drawn-cow"])
        flow.jump(to: .character)
        #expect(studio.mirrorNeed == nil)
        flow.choices.character.characterID = "drawn-cow"
        flow.choices.background.smoothsSkin = true
        #expect(studio.mirrorNeed?.characterID == "drawn-cow" && studio.mirrorNeed?.sceneID == nil)
        flow.jump(to: .shoot)
        let camera = Task { await studio.runCamera() }
        defer { camera.cancel() }
        while flow.choices.shoot.count < 1 {
            flow.startShot()
            await studio.shoot()
            await Task.yield()
        }
        #expect(try studio.folder?.photos() == ["photo-1-scene.jpg"])
        // The cow stands in the blue half, and the red half is as the camera saw it.
        let photo = try #require(studio.pictures.photos.first)
        let (left, right) = try (color(photo, 0.1, 0.1), color(photo, 0.75, 0.8))
        #expect(left[0] > 200 && left[2] < 60, "\(left)")
        #expect(right[0] > 100 || right[2] < 200, "\(right)")
    }

    /// Red, green and blue at a place from 0 to 1, counted from the top left.
    private func color(_ picture: CGImage, _ x: Double, _ y: Double) throws -> [Int] {
        let context = try #require(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        let size = CGSize(width: picture.width, height: picture.height)
        context.draw(
            picture,
            in: CGRect(
                x: -x * size.width, y: -(1 - y) * size.height, width: size.width,
                height: size.height))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        return (0..<3).map { Int(bytes[$0]) }
    }

    @Test func aCopiedPoseDoesNotWaitForTheWholeCountdown() async throws {
        let flow = FlowModel(layouts: try SheetLayouts.all())
        let studio = Studio(flow: flow, usesFakeCamera: true, root: root)
        flow.choices.character.togglePose(Pose.all[0].id)
        flow.jump(to: .shoot)
        flow.startShot()
        // The customers get a moment to move first.
        for _ in 1...3 { flow.choices.shoot.tick() }
        let camera = Task { await studio.runCamera() }
        let watch = Task { await studio.watchPose() }
        defer {
            camera.cancel()
            watch.cancel()
        }
        let end = ContinuousClock.now + .seconds(20)
        while flow.choices.shoot.phase != .counting(Shooting.hurrySeconds) && .now < end {
            try await Task.sleep(for: .milliseconds(50))
        }
        #expect(flow.choices.shoot.phase == .counting(Shooting.hurrySeconds))
        #expect(flow.isPoseCopied)

        flow.jump(to: .character)
        await watch.value
        #expect(flow.poseScore == nil)
    }

    /// Without a scene the film shows what the camera sees, and only at the shooting step.
    @Test func theShootingStepIsFilmed() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let flow = FlowModel(layouts: try SheetLayouts.all())
        let studio = Studio(flow: flow, usesFakeCamera: true, root: root)
        flow.jump(to: .character)
        studio.film()
        #expect(studio.folder == nil)
        flow.jump(to: .shoot)
        studio.film()
        let folder = try #require(studio.folder)
        let camera = Task { await studio.runCamera() }
        defer { camera.cancel() }
        let end = ContinuousClock.now + .seconds(20)
        while folder.filmPictures().count < 3 && .now < end {
            try await Task.sleep(for: .milliseconds(50))
        }
        let pictures = folder.filmPictures()
        #expect(pictures.count >= 3)
        let first = try #require(PhotoReader.read(Data(contentsOf: pictures[0]), longestSide: 4000))
        let shape = try #require(flow.layout?.photoShape)
        #expect(abs(Double(first.width) / Double(first.height) - shape) < 0.02)
        #expect(try color(first, 0.05, 0.5)[0] > 200, "a photo is not a mirror, so red is on the left")

        flow.jump(to: .character)
        studio.film()
        try await Task.sleep(for: .seconds(1))
        let count = folder.filmPictures().count
        try await Task.sleep(for: .seconds(1))
        #expect(folder.filmPictures().count == count)
    }

    @Test(.enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
    func withASceneTheFilmShowsTheScene() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let flow = FlowModel(layouts: try SheetLayouts.all())
        let studio = Studio(
            flow: flow, usesFakeCamera: true,
            scenes: SceneCatalog(folder: root.appending(path: "none")), root: root)
        await studio.loadScenes()
        flow.choices.background.sceneID = "painted-night"
        flow.jump(to: .shoot)
        studio.film()
        let folder = try #require(studio.folder)
        let camera = Task { await studio.runCamera() }
        let scene = Task { await studio.runScene() }
        defer {
            camera.cancel()
            scene.cancel()
        }
        let end = ContinuousClock.now + .seconds(30)
        while folder.filmPictures().count < 2 && .now < end {
            try await Task.sleep(for: .milliseconds(50))
        }
        let picture = try #require(
            PhotoReader.read(
                Data(contentsOf: try #require(folder.filmPictures().last)), longestSide: 4000))
        // The drawn person is the red half, and the blue one became night.
        #expect(try color(picture, 0.95, 0.5)[2] < 200)
        #expect(try color(picture, 0.1, 0.5)[0] > 150)
    }

    /// Better a photo with the booth's own backdrop than none.
    @Test func aSceneThatIsGoneLeavesThePhotoAsItIs() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let (studio, files) = try await shootOnce(scene: "gone.jpg")
        #expect(files == ["photo-1.jpg"])
        #expect(studio.pictures.photos.count == 1)
    }

    @Test func withoutACameraNoPoseIsLost() async {
        let flow = FlowModel(countdownSeconds: 0)
        let studio = Studio(flow: flow, usesFakeCamera: true, root: root)
        flow.jump(to: .shoot)
        flow.startShot()
        await studio.shoot()
        #expect(flow.choices.shoot.hasFailed && flow.choices.shoot.count == 0)
        #expect(studio.folder == nil)
    }
}
