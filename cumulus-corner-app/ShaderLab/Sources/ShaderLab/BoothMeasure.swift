import BoothCamera
import BoothCore
import BoothFaces
import BoothMatte
import BoothMirror
import BoothPoses
import BoothRender
import BoothSheets
import CoreGraphics
import CoreVideo
import Foundation
import Synchronization

/// `swift run -c release ShaderLab --booth`: how long customers wait for a photo and a sheet, and
/// how much memory a booth needs. It takes the same steps as `Studio` in the booth app, with a drawn
/// photo as large as a 12 megapixel camera's. The mirror runs all the time and has no window.
final class BoothMeasure {
    nonisolated private enum Step: String, CaseIterable {
        case open = "open the photo"
        case scene = "put the people into the scene"
        case dressed = "the same with an arm in front and smooth skin"
        case save = "save it"
        case copies = "copies for the screens"
        case sheet = "draw the sheet"
        case printFile = "file for the printer"
        case digital = "photos for the phone, all of a visit"
        case gif = "GIF"
    }

    nonisolated private enum Problem: Error { case noLayout, noPicture }

    private static let photosPerVisit = 8
    /// As long as the booth counts down.
    private static let pause = Duration.seconds(10)
    /// Without a pause, to see whether the memory keeps growing.
    private static let quickVisits = 9

    private let file: Data
    private let scene: CGImage
    private let arm: CGImage
    private let layout: SheetLayout
    private let path: LivePath
    private let photos = ScenePhotos { VisionMatte(.accurate) }
    private var times: [Step: [Double]] = [:]
    private var wholePhotos: [Double] = []

    static func printAll() async throws {
        print(Machine.description)
        let measure = try BoothMeasure()
        let recorder = Recorder()

        var mirror = try await measure.startMirror(recorder)
        try await Task.sleep(for: .seconds(20))
        await stop(mirror)
        report("mirror alone", recorder)

        try await measure.printLooks(recorder)

        mirror = try await measure.startMirror(recorder)
        try await measure.visit(pause: pause)
        await stop(mirror)
        report("mirror while photos are made", recorder)
        measure.report()

        var memory = [Machine.state().memoryMegabytes]
        for _ in 0..<quickVisits {
            mirror = try await measure.startMirror(recorder)
            try await measure.visit(pause: .zero)
            await stop(mirror)
            memory.append(Machine.state().memoryMegabytes)
        }
        print("memory after every visit, MB: " + memory.map { "\(Int($0))" }.joined(separator: ", "))
        print("heat at the end: \(Machine.state().heat) of 3")
    }

    private init() throws {
        guard let layout = try SheetLayouts.all().first else { throw Problem.noLayout }
        self.layout = layout
        file = try DigitalPhoto.jpeg(TestPicture.draw(width: 4032, height: 3024), quality: 0.95)
        scene = TestPicture.scene()
        arm = TestPicture.arm()
        path = try LivePath(scene: scene, size: LivePath.Size(shape: layout.photoShape))
    }

    // MARK: Looks

    /// The drawn camera shows nobody. Vision works on every picture as always, but what it finds is
    /// replaced by a person on the left half with a large face, or nothing would be drawn.
    nonisolated private struct DrawnMatte: Matte {
        let real = VisionMatte(.balanced)

        func mask(of picture: CVPixelBuffer) async throws -> MatteMask {
            _ = try await real.mask(of: picture)
            return try await FakeMatte().mask(of: picture)
        }
    }

    nonisolated private static func drawnFace(_ picture: CVPixelBuffer) async throws -> [LiveFace] {
        _ = try await FaceFinder().faces(in: picture)
        return [LiveFace(box: CGRect(x: 0.15, y: 0.25, width: 0.2, height: 0.4))]
    }

    /// The newest picture of the camera, for whoever looks for poses.
    nonisolated private final class Newest: Sendable {
        private let frame = Mutex<CameraFrame?>(nil)

        func put(_ new: CameraFrame) { frame.withLock { $0 = new } }

        func take() -> CameraFrame? {
            frame.withLock { frame in
                defer { frame = nil }
                return frame
            }
        }
    }

    /// `Studio.watchPose`: a look, and then a pause. Gives how long every look took, with the wait
    /// for the mirror's own turn on Vision.
    nonisolated private static func lookForPoses(_ newest: Newest) -> Task<[Double], any Error> {
        Task.detached {
            var times: [Double] = []
            while !Task.isCancelled {
                if let frame = newest.take() {
                    let start = ContinuousClock.now
                    do {
                        _ = try await PoseFinder().bodies(in: frame.pixelBuffer)
                    } catch {
                        // Vision gives an error for the look that was going on at the end.
                        if Task.isCancelled { break }
                        throw error
                    }
                    times.append((ContinuousClock.now - start) / .milliseconds(1))
                }
                try? await Task.sleep(for: .milliseconds(200))
            }
            return times
        }
    }

    /// `FilmReel`: a copy of the mirror every half second, made into a small JPEG.
    nonisolated private static func filming(
        shape: Double
    ) -> @Sendable () -> (@Sendable (Picture) -> Void)? {
        let next = Mutex(ContinuousClock.now)
        return {
            let isWanted = next.withLock { next in
                guard next <= .now else { return false }
                next = .now + FastFilm.pause
                return true
            }
            guard isWanted else { return nil }
            return { picture in
                Task.detached(priority: .utility) {
                    _ = try FastFilm.picture(picture.image(), shape: shape)
                }
            }
        }
    }

    /// What an arm in front, smooth skin, the pose game and the film cost, one after the other.
    private func printLooks(_ recorder: Recorder) async throws {
        var smooth = LiveLook()
        smooth.skin = 1
        let arm = TestPicture.arm(width: scene.width, height: scene.height)
        let start = ContinuousClock.now
        try await FaceFinder().prepare()
        print("getting ready to find faces: \(Self.text((ContinuousClock.now - start) / .milliseconds(1))) ms")
        try await PoseFinder().prepare()
        let film = Self.filming(shape: layout.photoShape)
        typealias Copying = @Sendable () -> (@Sendable (Picture) -> Void)?
        let looks:
            [(name: String, front: CGImage?, look: LiveLook, hasPoses: Bool, copying: Copying)] = [
                ("somebody in front of the scene", nil, LiveLook(), false, { nil }),
                ("the same with an arm in front", arm, LiveLook(), false, { nil }),
                ("the same with an arm and smooth skin", arm, smooth, false, { nil }),
                ("arm, skin and the pose game", arm, smooth, true, { nil }),
                ("arm, skin, the pose game and the film", arm, smooth, true, film),
                ("only the pose game", nil, LiveLook(), true, { nil }),
            ]
        for look in looks {
            try await path.setScene(scene, front: look.front)
            let newest = Newest()
            let mirror = try await startMirror(
                recorder, DrawnMatte(), look: look.look, faces: Self.drawnFace,
                copying: look.copying, newest: newest)
            let poses = look.hasPoses ? Self.lookForPoses(newest) : nil
            try await Task.sleep(for: .seconds(look.look.skin > 0 ? 22 : 12))
            poses?.cancel()
            let times = try await poses?.value ?? []
            await Self.stop(mirror)
            Self.report(look.name, recorder)
            if !times.isEmpty { Self.printLine("\(times.count) looks for poses, ms", times) }
        }
        try await path.setScene(scene)
    }

    // MARK: Mirror

    private func startMirror(
        _ recorder: Recorder, _ matte: any Matte = VisionMatte(.balanced),
        look: LiveLook = LiveLook(),
        faces: @escaping @Sendable (CVPixelBuffer) async throws -> [LiveFace] = { _ in [] },
        copying: @escaping @Sendable () -> (@Sendable (Picture) -> Void)? = { nil },
        newest: Newest? = nil
    ) async throws -> Task<Void, any Error> {
        recorder.restart(keepsAll: true)
        let loop = MirrorLoop(
            matte: matte, path: path, screen: nil, look: { look }, faces: faces,
            onShot: { recorder.add($0) }, copying: copying)
        let feed = try await FakeCamera().start()
        // The booth app hands the pictures on like this too.
        let (frames, continuation) = AsyncStream.makeStream(
            of: CameraFrame.self, bufferingPolicy: .bufferingNewest(1))
        let camera = Task.detached {
            for await frame in feed.frames {
                newest?.put(frame)
                continuation.yield(frame)
            }
            continuation.finish()
        }
        return Task {
            defer { camera.cancel() }
            try await loop.run(frames)
        }
    }

    /// The path is free for the next mirror only when the last picture is done.
    private static func stop(_ mirror: Task<Void, any Error>) async {
        mirror.cancel()
        _ = await mirror.result
    }

    /// Without the first two seconds, which are for warming up.
    private static func report(_ name: String, _ recorder: Recorder) {
        let recording = recorder.all
        let end = recording.length.rounded(.down)
        guard let all = recording.numbers(from: 2, to: end) else { return print("\(name): nothing") }
        let seconds = stride(from: 2, to: end, by: 1).map {
            recording.numbers(from: $0, to: $0 + 1)?.picturesPerSecond ?? 0
        }
        print("\(name), \(Int(end - 2)) s: \(LabText.line(all))")
        print("  pictures in the worst second: \(Int(seconds.min() ?? 0))")
        print("  Vision, slowest in 100: \(Self.text(all.matte.slow)); GPU: \(Self.text(all.gpu.slow))")
        if let faces = all.faces {
            print("  looking for faces: \(Self.text(faces.middle)), slowest in 100: \(Self.text(faces.slow))")
        }
        print("  GPU, putting it together: \(Self.text(all.stages[LiveStage.compose.rawValue].middle))")
        print("  most memory: \(Int(all.state.memoryMegabytes)) MB")
    }

    // MARK: Visit

    private func visit(pause: Duration) async throws {
        var files: [Data] = []
        var large: [CGImage] = []
        var next = ContinuousClock.now
        for _ in 0..<Self.photosPerVisit {
            next += pause
            try await Task.sleep(until: next)
            let start = ContinuousClock.now
            let photo = try await takePhoto()
            // The booth makes only one of the two pictures.
            let twice = times[.dressed]?.last ?? 0
            wholePhotos.append((ContinuousClock.now - start) / .milliseconds(1) - twice)
            files.append(photo.file)
            large.append(photo.large)
        }

        let (layout, picked) = (layout, Array(large.prefix(layout.photoCount)))
        let sheet = try await timed(.sheet) {
            try SheetComposer.compose(
                layout, photos: picked, code: try QRCode("https://example.com/a/ABCDEFGH"))
        }
        _ = try await timed(.printFile) { try SheetComposer.png(SheetComposer.forPrinter(sheet)) }
        let all = files
        _ = try await timed(.digital) { try all.map { try DigitalPhoto.jpeg(from: $0) } }
        _ = try await timed(.gif) {
            try MovingPhoto.gif(
                of: all.compactMap {
                    PhotoReader.read($0, longestSide: MovingPhoto.longestSide)
                })
        }
        await photos.clear()
    }

    /// `Studio.withScene` and `Studio.copies`.
    private func takePhoto() async throws -> (file: Data, large: CGImage) {
        let (file, scene, shape, photos) = (file, scene, layout.photoShape, photos)
        let photo = try await timed(.open) {
            guard let photo = PhotoReader.read(file, longestSide: 4096) else {
                throw Problem.noPicture
            }
            return photo
        }
        let finished = try await timed(.scene) {
            try await photos.photo(photo, in: scene, shape: shape)
        }
        var smooth = LiveLook()
        smooth.skin = 1
        let (look, arm) = (smooth, arm)
        _ = try await timed(.dressed) {
            try await photos.photo(photo, in: scene, front: arm, shape: shape, look: look)
        }
        let saved = try await timed(.save) { try DigitalPhoto.jpeg(finished, quality: 0.95) }
        let large = try await timed(.copies) {
            guard let large = PhotoReader.read(saved, longestSide: 2400),
                PhotoReader.read(saved, longestSide: 480) != nil
            else { throw Problem.noPicture }
            return large
        }
        return (saved, large)
    }

    /// Away from the main thread, like in the app.
    private func timed<Result: Sendable>(
        _ step: Step, _ work: @escaping @Sendable () async throws -> Result
    ) async throws -> Result {
        let start = ContinuousClock.now
        let result = try await Task.detached(priority: .userInitiated, operation: work).value
        times[step, default: []].append((ContinuousClock.now - start) / .milliseconds(1))
        return result
    }

    private func report() {
        print("one visit, \(Self.photosPerVisit) photos of 4032 x 3024")
        print("  in milliseconds, middle / slowest:")
        Self.printLine("a whole photo", wholePhotos)
        for step in Step.allCases { Self.printLine("  \(step.rawValue)", times[step] ?? []) }
    }

    private static func printLine(_ name: String, _ values: [Double]) {
        guard let spread = Spread(values), let slowest = values.max() else { return }
        print("  \(name): \(text(spread.middle)) / \(text(slowest))")
    }

    private static func text(_ value: Double) -> String { String(format: "%.1f", value) }
}
