import BoothCamera
import BoothMatte
import BoothMirror
import BoothRender
import BoothScenes
import CoreGraphics
import Foundation

/// Puts the customers in front of the scene they chose and next to the character, in the mirror
/// and in every photo.
/// Only on a Mac that has Metal 4; the others offer no scenes.
final class SceneStage {
    /// Everything the camera did not see, in the shape of the printed photo.
    struct Setting: Equatable {
        /// `nil`: the booth's own backdrop.
        var sceneID: String?
        /// `nil`: nobody.
        var characterID: String?
        var smoothsSkin = false
        /// Width divided by height.
        var shape: Double

        /// Nothing to add, so the camera's own picture is the right one.
        var isPlain: Bool { sceneID == nil && characterID == nil && !smoothsSkin }

        fileprivate var look: LiveLook {
            var look = LiveLook()
            look.skin = smoothsSkin ? SceneStage.smoothSkin : 0
            return look
        }

        /// The same pictures around the customers, whatever happens to their skin.
        fileprivate func looksLike(_ other: Setting) -> Bool {
            sceneID == other.sceneID && characterID == other.characterID && shape == other.shape
        }
    }

    enum Problem: Error { case noPicture }

    /// Half of what is possible. Not tried on a real face yet.
    private static let smoothSkin: Float = 0.5

    let screen = LiveScreen()
    private let catalog: SceneCatalog
    private let cast: CharacterCatalog
    private let usesFakePeople: Bool
    private let photos: ScenePhotos
    private let reel: FilmReel
    private var art: (setting: Setting, picture: StagePicture)?
    private var path: (shape: Double, path: LivePath)?
    /// The camera's pictures go in here while the mirror shows a scene.
    private var frames: AsyncStream<CameraFrame>.Continuation?
    private var mirror: Task<Void, any Error>?
    /// Pictures since the mirror last started.
    private var drawn = 0

    init?(
        catalog: SceneCatalog, cast: CharacterCatalog, reel: FilmReel, usesFakePeople: Bool
    ) {
        guard Engine.isSupported else { return nil }
        self.catalog = catalog
        self.cast = cast
        self.reel = reel
        self.usesFakePeople = usesFakePeople
        photos = ScenePhotos { usesFakePeople ? FakeMatte() as any Matte : VisionMatte(.accurate) }
    }

    /// Read again for every visit, so a new picture is there without a restart.
    func tiles() async -> [SceneCatalog.Tile] {
        await Task.detached { [catalog] in catalog.tiles() }.value
    }

    func characters() async -> [CharacterCatalog.Tile] {
        await Task.detached { [cast] in cast.tiles() }.value
    }

    /// Lets go of the large pictures between two visits.
    func clear() {
        art = nil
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
        let path = try await path(for: setting.shape, art(of: setting))
        try Task.checkCancellation()

        let (stream, continuation) = AsyncStream.makeStream(
            of: CameraFrame.self, bufferingPolicy: .bufferingNewest(1))
        frames = continuation
        defer { frames = nil }
        drawn = 0
        let look = setting.look
        let loop = MirrorLoop(
            matte: usesFakePeople ? FakeMatte() : VisionMatte(.balanced), path: path,
            screen: screen,
            look: { look },
            onShot: { _ in
                Task { @MainActor in
                    self.drawn += 1
                    // The second one: from here on nothing older can be on the screen.
                    if self.drawn == 2 { isReady() }
                }
            },
            copying: { [reel] in
                guard let keep = reel.next() else { return nil }
                return { picture in keep { try picture.image() } }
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
        let art = try await art(of: setting)
        return try await photos.photo(
            photo, in: art.behind, front: art.front, shape: setting.shape, look: setting.look)
    }

    // MARK: Large things, made away from the main thread and kept

    private func art(of setting: Setting) async throws -> StagePicture {
        if let art, art.setting.looksLike(setting) { return art.picture }
        let picture = await Task.detached { [catalog, cast] () -> StagePicture? in
            var scene: CGImage?
            if let id = setting.sceneID {
                scene = catalog.picture(of: id)
                guard scene != nil else { return nil }
            }
            // Customers can do without a character whose pictures are gone.
            let character = setting.characterID.flatMap { cast.parts(of: $0) }
            return StagePicture(scene: scene, character: character, shape: setting.shape)
        }.value
        guard let picture else { throw Problem.noPicture }
        art = (setting, picture)
        return picture
    }

    private func path(for shape: Double, _ art: StagePicture) async throws -> LivePath {
        if let path, path.shape == shape {
            try await path.path.setScene(art.behind, front: art.front)
            return path.path
        }
        let made = try await Task.detached {
            try LivePath(
                scene: art.behind, front: art.front, size: LivePath.Size(shape: shape))
        }.value
        path = (shape, made)
        return made
    }
}
