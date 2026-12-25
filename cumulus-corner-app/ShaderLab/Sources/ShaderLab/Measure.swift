import BoothRender
import Foundation

/// `swift run -c release ShaderLab --measure`: how long the GPU needs for every draft, and how
/// long it takes from saving a file to the new picture.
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
