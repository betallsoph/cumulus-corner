import BoothCamera
import BoothCore
import BoothMatte
import BoothMirror
import BoothRender
import BoothSheets
import CoreGraphics
import Foundation

/// `swift run -c release ShaderLab --booth`: how long customers wait for a photo and a sheet, and
/// how much memory a booth needs. It takes the same steps as `Studio` in the booth app, with a drawn
/// photo as large as a 12 megapixel camera's. The mirror runs all the time and has no window.
final class BoothMeasure {
    nonisolated private enum Step: String, CaseIterable {
        case open = "open the photo"
        case scene = "put the people into the scene"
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
        path = try LivePath(scene: scene, size: LivePath.Size(shape: layout.photoShape))
    }

    // MARK: Mirror

    private func startMirror(_ recorder: Recorder) async throws -> Task<Void, any Error> {
        recorder.restart(keepsAll: true)
        let loop = MirrorLoop(
            matte: VisionMatte(.balanced), path: path, screen: nil, onShot: { recorder.add($0) })
        let feed = try await FakeCamera().start()
        return Task { try await loop.run(feed.frames) }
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
            wholePhotos.append((ContinuousClock.now - start) / .milliseconds(1))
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
