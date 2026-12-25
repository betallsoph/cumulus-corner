import BoothCamera
import BoothMatte
import BoothRender
import Foundation

/// `swift run -c release ShaderLab --measure`: how long the GPU needs for every draft, how long
/// it takes from saving a file to the new picture, and a first look at the mirror with the fake
/// camera. The real numbers of the mirror come from its window.
enum Measure {
    static func printAll() throws {
        let engine = try Engine()
        for (width, height) in [(1552, 1552), (5120, 2880)] {
            let source = try engine.picture(TestPicture.draw(width: width, height: height))
            for files in EffectFiles.all(in: Drafts.folder) {
                let effect = try engine.load(files)
                let times = try (0..<40).map { _ in
                    try engine.run(effect, on: source, values: effect.info.defaults).gpuMilliseconds
                }.dropFirst(10).sorted()
                print("\(files.name) \(width)x\(height): \(format(times[times.count / 2])) ms, slowest \(format(times.last!)) ms")
            }
        }
        let times = try saveTimes().sorted()
        print("save to new picture: \(format(times[times.count / 2])) ms, slowest \(format(times.last!)) ms")
    }

    static func printMirror() async throws {
        for level in VisionMatte.Level.allCases { try await printMirror(level) }
    }

    private static func printMirror(_ level: VisionMatte.Level) async throws {
        let path = try LivePath(scene: TestPicture.draw(width: 2700, height: 1800, onlyScene: true))
        try await path.setEffects(EffectFiles.all(in: Drafts.folder).map { ($0, nil) })
        let recorder = Recorder()
        recorder.restart(keepsAll: true)
        let loop = MirrorLoop(
            matte: VisionMatte(level), path: path, screen: nil, recorder: recorder, look: { LiveLook() })
        let feed = try await FakeCamera().start()
        let running = Task { try await loop.run(feed.frames) }
        try await Task.sleep(for: .seconds(12))
        running.cancel()
        let outcome = await running.result
        // The first two seconds are for warming up.
        guard let numbers = recorder.all.numbers(from: 2, to: 10) else { return try outcome.get() }
        print("mirror, fake camera, Vision \(level.rawValue): \(LabText.line(numbers))")
        for stage in LiveStage.allCases {
            let time = numbers.stages[stage.rawValue]
            print("  \(stage): \(format(time.middle)) ms, slowest in 100 \(format(time.slow)) ms")
        }
    }

    /// Saves a changed shader in a temporary folder, the way an editor does, and waits.
    private static func saveTimes() throws -> [Double] {
        let folder = FileManager.default.temporaryDirectory.appending(path: "ShaderLab-\(UUID())")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let files = try Drafts.create("Measure", in: folder)
        let model = LabModel(drafts: folder)
        let text = try String(contentsOf: files.shader, encoding: .utf8)
        return try (0..<10).map { round in
            RunLoop.main.run(until: .now + 0.3)
            let before = model.pictureCount
            let start = ContinuousClock.now
            try (text + "// \(round)\n").write(to: files.shader, atomically: true, encoding: .utf8)
            while model.pictureCount == before, ContinuousClock.now - start < .seconds(5) {
                RunLoop.main.run(until: .now + 0.001)
            }
            return (ContinuousClock.now - start) / .milliseconds(1)
        }
    }

    private static func format(_ milliseconds: Double) -> String {
        String(format: "%.2f", milliseconds)
    }
}
