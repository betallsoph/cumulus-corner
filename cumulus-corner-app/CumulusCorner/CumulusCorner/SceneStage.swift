import BoothCamera
import BoothMatte
import BoothMirror
import BoothRender
import BoothScenes
import CoreGraphics
import Foundation

/// Puts the customers in front of the scene they chose, in the mirror and in every photo.
/// Only on a Mac that has Metal 4; the others offer no scenes.
final class SceneStage {
    /// What is behind the customers, in the shape of the printed photo.
    struct Setting: Equatable {
        var sceneID: String
        /// Width divided by height.
        var shape: Double
    }

    enum Problem: Error { case noPicture }

    let screen = LiveScreen()
    private let catalog: SceneCatalog
    private let usesFakePeople: Bool
    private let photos: ScenePhotos
    private var scene: (id: String, picture: CGImage)?
    private var path: (shape: Double, path: LivePath)?
    /// The camera's pictures go in here while the mirror shows a scene.
    private var frames: AsyncStream<CameraFrame>.Continuation?
    private var mirror: Task<Void, any Error>?
    /// Pictures since the mirror last started.
    private var drawn = 0

    init?(catalog: SceneCatalog, usesFakePeople: Bool) {
        guard Engine.isSupported else { return nil }
        self.catalog = catalog
        self.usesFakePeople = usesFakePeople
        photos = ScenePhotos { usesFakePeople ? FakeMatte() as any Matte : VisionMatte(.accurate) }
    }

    /// Read again for every visit, so a new picture is there without a restart.
    func tiles() async -> [SceneCatalog.Tile] {
        await Task.detached { [catalog] in catalog.tiles() }.value
    }

    /// Lets go of the large pictures between two visits.
    func clear() {
        scene = nil
        Task { [photos] in await photos.clear() }
    }

    // MARK: Mirror

    /// Draws the mirror until the task is cancelled. `isReady` comes once, when `screen` shows it.
    func run(_ setting: Setting, isReady: @escaping @MainActor () -> Void) async throws {
        // Only one at a time can draw; the next one waits until the last picture is done.
        let before = mirror
        before?.cancel()
        let task = Task {
            _ = await before?.result
            try await draw(setting, isReady: isReady)
        }
        mirror = task
        try await withTaskCancellationHandler {
            try await task.value
        } onCancel: {
            task.cancel()
        }
    }

    private func draw(
        _ setting: Setting, isReady: @escaping @MainActor () -> Void
    ) async throws {
        let picture = try await picture(of: setting.sceneID)
        let path = try await path(for: setting.shape, picture)
        try Task.checkCancellation()

        let (stream, continuation) = AsyncStream.makeStream(
            of: CameraFrame.self, bufferingPolicy: .bufferingNewest(1))
        frames = continuation
        defer { frames = nil }
        drawn = 0
        let loop = MirrorLoop(
            matte: usesFakePeople ? FakeMatte() : VisionMatte(.balanced), path: path,
            screen: screen,
            onShot: { _ in
                Task { @MainActor in
                    self.drawn += 1
                    // The second one: from here on nothing older can be on the screen.
                    if self.drawn == 2 { isReady() }
                }
            })
        do {
            try await loop.run(stream)
        } catch {
            // Whatever broke, the next try gets a fresh one.
            self.path = nil
            throw error
        }
    }

    func show(_ frame: CameraFrame) {
        frames?.yield(frame)
    }

    // MARK: Photos

    /// The photo the way the mirror showed it, with all its pixels.
    func photo(_ photo: CGImage, in setting: Setting) async throws -> CGImage {
        try await photos.photo(
            photo, in: picture(of: setting.sceneID), shape: setting.shape)
    }

    // MARK: Large things, made away from the main thread and kept

    private func picture(of id: String) async throws -> CGImage {
        if let scene, scene.id == id { return scene.picture }
        guard let picture = await Task.detached(operation: { [catalog] in catalog.picture(of: id) }).value
        else { throw Problem.noPicture }
        scene = (id, picture)
        return picture
    }

    private func path(for shape: Double, _ picture: CGImage) async throws -> LivePath {
        if let path, path.shape == shape {
            try await path.path.setScene(picture)
            return path.path
        }
        let made = try await Task.detached {
            try LivePath(scene: picture, size: LivePath.Size(shape: shape))
        }.value
        path = (shape, made)
        return made
    }
}
