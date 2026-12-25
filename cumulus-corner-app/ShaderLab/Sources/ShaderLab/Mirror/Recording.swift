import BoothCamera
import BoothRender
import Foundation

/// The middle value of many, and the slowest in 100.
nonisolated struct Spread: Equatable, Sendable {
    let middle: Double
    let slow: Double

    init?(_ values: [Double]) {
        guard !values.isEmpty else { return nil }
        let sorted = values.sorted()
        middle = sorted[sorted.count / 2]
        slow = sorted[Int((Double(sorted.count) * 0.99).rounded(.up)) - 1]
    }
}

/// What macOS says about the machine.
nonisolated struct MachineState: Equatable, Sendable {
    /// 0 nominal, 1 fair, 2 serious, 3 critical, as in `ProcessInfo.ThermalState`.
    var heat = 0
    var memoryMegabytes = 0.0
}

/// The numbers of one measuring run. No picture is kept, only times.
nonisolated struct Recording: Sendable {
    struct Shot: Sendable {
        /// When the camera took it, in seconds.
        var time: Double
        /// From that moment until it got here, in milliseconds.
        var arrival: Double
        /// Finding the people, in milliseconds.
        var matte: Double
        /// Every GPU stage in milliseconds, in the order of `LiveStage`.
        var stages: [Double]
    }

    /// The numbers of one stretch of time.
    struct Numbers: Sendable {
        var picturesPerSecond: Double
        /// Pictures the camera took that never got through.
        var dropped: Int
        var arrival: Spread
        var matte: Spread
        var stages: [Spread]
        var gpu: Spread
        /// From the camera to the screen. Missing when nothing was shown.
        var delay: Spread?
        /// The hottest and the biggest in this stretch.
        var state: MachineState
    }

    /// Without this, only the last seconds are kept.
    var keepsAll = false

    private(set) var shots: [Shot] = []
    private var shown: [Double: Double] = [:]
    private var states: [Int: MachineState] = [:]
    private var start: Double?

    /// Seconds from the first picture to the last.
    var length: Double { (shots.last?.time ?? 0) - (start ?? 0) }

    mutating func add(_ shot: Shot, state: () -> MachineState) {
        let start = start ?? shot.time
        self.start = start
        shots.append(shot)
        let second = Int(shot.time - start)
        if states[second] == nil { states[second] = state() }
        if !keepsAll, shots.count > 600 {
            shots.removeFirst(300)
            let oldest = shots[0].time
            shown = shown.filter { $0.key >= oldest }
            states = states.filter { $0.key >= Int(oldest - start) }
        }
    }

    /// The picture the camera took at `time` appeared at `moment`. May come before `add`.
    mutating func wasShown(_ time: Double, at moment: Double) {
        shown[time] = moment
    }

    /// The numbers between two moments, in seconds since the first picture.
    func numbers(from: Double, to: Double) -> Numbers? {
        guard to > from else { return nil }
        let part = shots[firstShot(at: from)..<firstShot(at: to)]
        guard let arrival = Spread(part.map(\.arrival)), let matte = Spread(part.map(\.matte)),
            let gpu = Spread(part.map { $0.stages.reduce(0, +) })
        else { return nil }

        // The gap in front of a picture belongs to the stretch the picture is in.
        var dropped = 0
        for index in part.indices where index > shots.startIndex {
            let gap = shots[index].time - shots[index - 1].time
            dropped += max(0, Int((gap * CameraFormat.wantedFramesPerSecond).rounded()) - 1)
        }
        let seconds = states.filter { Double($0.key) >= from.rounded(.down) && Double($0.key) < to }
        return Numbers(
            picturesPerSecond: Double(part.count) / (to - from),
            dropped: dropped,
            arrival: arrival,
            matte: matte,
            stages: LiveStage.allCases.compactMap { stage in Spread(part.map { $0.stages[stage.rawValue] }) },
            gpu: gpu,
            delay: Spread(part.compactMap { shot in shown[shot.time].map { ($0 - shot.time) * 1000 } }),
            state: MachineState(
                heat: seconds.values.map(\.heat).max() ?? 0,
                memoryMegabytes: seconds.values.map(\.memoryMegabytes).max() ?? 0))
    }

    /// The first picture at or after a moment. Pictures are in order, so half of what is left
    /// drops out with every look.
    private func firstShot(at seconds: Double) -> Int {
        var (low, high) = (shots.startIndex, shots.endIndex)
        while low < high {
            let middle = (low + high) / 2
            if shots[middle].time - (start ?? 0) < seconds { low = middle + 1 } else { high = middle }
        }
        return low
    }

    /// The last full second.
    var latest: Numbers? {
        let end = length.rounded(.down)
        return numbers(from: end - 1, to: end)
    }

    /// One line per second, for a spreadsheet.
    func csv() -> String {
        let stages = LiveStage.allCases.map { "\($0)_ms" }
        let head =
            ["second", "pictures_per_second", "dropped", "arrival_ms", "matte_ms", "matte_slow_ms"] + stages
            + ["gpu_ms", "gpu_slow_ms", "delay_ms", "delay_slow_ms", "heat", "memory_mb"]
        var lines = [head.joined(separator: ",")]
        for second in 0..<Int(length) {
            guard let now = numbers(from: Double(second), to: Double(second + 1)) else {
                lines.append("\(second),0")
                continue
            }
            var line = ["\(second)", Self.text(now.picturesPerSecond), "\(now.dropped)"]
            line += [now.arrival.middle, now.matte.middle, now.matte.slow].map(Self.text)
            line += now.stages.map { Self.text($0.middle) }
            line += [now.gpu.middle, now.gpu.slow].map(Self.text)
            line += [now.delay?.middle, now.delay?.slow].map { $0.map(Self.text) ?? "" }
            line += ["\(now.state.heat)", Self.text(now.state.memoryMegabytes)]
            lines.append(line.joined(separator: ","))
        }
        return lines.joined(separator: "\n") + "\n"
    }

    /// The minutes a run is judged at. A short run has fewer.
    var minutes: [Int] { [1, 2, 5, 10, 20].filter { Double($0 * 60) <= length + 1 } }

    static func text(_ value: Double) -> String { String(format: "%.2f", value) }
}
