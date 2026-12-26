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
            flow.pressShoot()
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

    /// When the time is up the clock presses, and it may do so right after a photo, before the
    /// windows are drawn again.
    @Test func aPressRightAfterAPhotoTakesTheNextOne() async throws {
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
        while flow.choices.shoot.count < Shooting.samplePoses && .now < end {
            flow.pressShoot()
            await Task.yield()
        }
        #expect(flow.choices.shoot.count == Shooting.samplePoses)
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
            flow.pressShoot()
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

    /// Better a photo with the booth's own backdrop than none.
    @Test func aSceneThatIsGoneLeavesThePhotoAsItIs() async throws {
        defer { try? FileManager.default.removeItem(at: root) }
        let (studio, files) = try await shootOnce(scene: "gone.jpg")
        #expect(files == ["photo-1.jpg"])
        #expect(studio.pictures.photos.count == 1)
    }

    @Test func withoutACameraThePressIsGivenBack() async {
        let flow = FlowModel(countdownSeconds: 0)
        let studio = Studio(flow: flow, usesFakeCamera: true, root: root)
        flow.jump(to: .shoot)
        flow.pressShoot()
        await studio.shoot()
        #expect(flow.choices.shoot.hasFailed && flow.choices.shoot.count == 0)
        #expect(studio.folder == nil)
    }
}
