/// Measures pictures per second from the camera's own timestamps.
nonisolated struct FrameRateMeter {
    private let window: Double
    private var times: [Double] = []

    init(window: Double = 2) {
        self.window = window
    }

    mutating func add(_ time: Double) {
        if let last = times.last, time <= last { times.removeAll() }
        times.append(time)
        times.removeAll { $0 < time - window }
    }

    /// `nil` until there are two pictures to compare.
    var framesPerSecond: Double? {
        guard let first = times.first, let last = times.last, last > first else { return nil }
        return Double(times.count - 1) / (last - first)
    }
}
