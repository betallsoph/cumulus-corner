import BoothCamera
import BoothMatte
import BoothMirror
import BoothRender
import CoreGraphics
import Foundation
import Synchronization

/// The mirror window: what runs, how it looks, and the measuring.
@Observable
final class MirrorModel {
    enum Camera: CaseIterable {
        case real, fake
    }

    var camera = Camera.real {
        didSet { if camera != oldValue { restart() } }
    }
    var level = VisionMatte.Level.balanced {
        didSet { if level != oldValue { restart() } }
    }
    var look = LiveLook() {
        didSet { sharedLook.value.withLock { $0 = look } }
    }

    private(set) var isRunning = false
    private(set) var problem: String?
    private(set) var cameraFormat: CameraFormat?
    private(set) var now: Recording.Numbers?
    /// Seconds left of a measuring run.
    private(set) var secondsLeft: Int?
    /// The table of the last measuring run.
    private(set) var result: String?

    @ObservationIgnored let screen = LiveScreen()
    @ObservationIgnored private let results: URL
    @ObservationIgnored private let recorder = Recorder()
    @ObservationIgnored private let sharedLook = SharedLook()
    @ObservationIgnored private var path: LivePath?
    @ObservationIgnored private var scene = TestPicture.scene()
    @ObservationIgnored private var task: Task<Void, Never>?
    @ObservationIgnored private var measuring: Double?
    @ObservationIgnored private var activity: (any NSObjectProtocol)?

    init(results: URL = URL(filePath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().appending(path: "Results")
    ) {
        self.results = results
    }

    func start() {
        guard task == nil else { return }
        problem = nil
        isRunning = true
        task = Task {
            await run()
            finishMeasuring()
            now = nil
            isRunning = false
            task = nil
        }
    }

    func stop() {
        task?.cancel()
    }

    /// Runs for `seconds`, then saves the numbers. Stopping earlier saves what there is.
    func measure(seconds: Double) {
        guard isRunning, measuring == nil else { return }
        recorder.restart(keepsAll: true)
        result = nil
        measuring = seconds
        secondsLeft = Int(seconds)
        activity = ProcessInfo.processInfo.beginActivity(
            options: [.userInitiated, .idleDisplaySleepDisabled], reason: "Measuring")
    }

    /// Every level of `run`, one after the other, each from a fresh start. False when it ended
    /// early: something went wrong, or somebody closed the window or stopped the camera.
    func measure(_ run: MirrorRun) async -> Bool {
        if run.isFake { camera = .fake }
        for level in run.levels {
            stop()
            await wait { !isRunning }
            self.level = level
            start()
            // The first time, macOS asks for the camera, and somebody has to answer.
            await wait { now != nil || !isRunning }
            measure(seconds: run.seconds)
            await wait { result != nil || !isRunning }
            // Stopping also saves a result, but only of the time until then.
            guard isRunning, !Task.isCancelled else { return false }
        }
        stop()
        await wait { !isRunning }
        return true
    }

    func openScene(_ file: URL) {
        do {
            scene = try Photo.read(file, longestSide: 5120)
        } catch {
            problem = LabText.explain(error)
            return
        }
        guard let path else { return }
        Task { [scene] in
            do { try await path.setScene(scene) } catch { problem = LabText.explain(error) }
        }
    }

    /// Creates the folder first, so there is always something to show.
    func resultsFolder() -> URL {
        try? FileManager.default.createDirectory(at: results, withIntermediateDirectories: true)
        return results
    }

    private func wait(for done: () -> Bool) async {
        while !done(), (try? await Task.sleep(for: .milliseconds(200))) != nil {}
    }

    private func restart() {
        guard let running = task else { return }
        running.cancel()
        Task {
            await running.value
            start()
        }
    }

    private func run() async {
        let source: any CameraSource = camera == .real ? RealCamera() : FakeCamera()
        do {
            let path = try self.path ?? LivePath(scene: scene)
            self.path = path
            try await path.setEffects(EffectFiles.all(in: Drafts.folder).map { ($0, nil) })
            let feed = try await source.start()
            cameraFormat = feed.format
            recorder.restart(keepsAll: false)
            let clock = Task { await everySecond() }
            defer { clock.cancel() }
            let loop = MirrorLoop(
                matte: VisionMatte(level), path: path, screen: screen,
                look: { [sharedLook] in sharedLook.value.withLock { $0 } },
                onShown: { [recorder] in recorder.wasShown($0, at: $1) },
                onShot: { [recorder] in recorder.add($0) })
            try await loop.run(feed.frames)
        } catch {
            // Stopping on purpose may end in an error too.
            if !Task.isCancelled {
                problem = LabText.explain(error)
                // Whatever broke, the next start gets a fresh one.
                path = nil
            }
        }
        await source.stop()
    }

    private func everySecond() async {
        while (try? await Task.sleep(for: .seconds(1))) != nil {
            now = recorder.latest
            guard let measuring else { continue }
            secondsLeft = max(0, Int((measuring - recorder.length).rounded(.up)))
            if recorder.length >= measuring { finishMeasuring() }
        }
    }

    private func finishMeasuring() {
        guard measuring != nil else { return }
        measuring = nil
        secondsLeft = nil
        if let activity { ProcessInfo.processInfo.endActivity(activity) }
        activity = nil
        let recording = recorder.all
        recorder.restart(keepsAll: false)
        guard recording.length >= 1 else { return }

        let size = screen.layer.drawableSize
        let table = LabText.table(
            recording,
            about: [
                Machine.description,
                "Camera: \(camera == .fake ? "\(LabText.fakeCamera), " : "")\(cameraFormat?.description ?? "?")",
                "Vision: \(level.rawValue)", "\(LabText.window): \(Int(size.width))x\(Int(size.height))",
            ])
        result = table
        let name =
            Date.now.formatted(.verbatim(
                "\(year: .defaultDigits)-\(month: .twoDigits)-\(day: .twoDigits)-\(hour: .twoDigits(clock: .twentyFourHour, hourCycle: .zeroBased))\(minute: .twoDigits)\(second: .twoDigits)",
                timeZone: .current, calendar: Calendar(identifier: .gregorian))) + "-\(level.rawValue)"
        do {
            let folder = resultsFolder()
            try recording.csv().write(
                to: folder.appending(path: name + ".csv"), atomically: true, encoding: .utf8)
            try table.write(
                to: folder.appending(path: name + ".md"), atomically: true, encoding: .utf8)
        } catch {
            problem = LabText.explain(error)
        }
    }
}

/// The sliders, read by the loop for every picture.
nonisolated private final class SharedLook: Sendable {
    let value = Mutex(LiveLook())
}
