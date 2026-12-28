/// Every step has its own time, as in the photo booths people know. It counts the seconds that
/// went by and never looks at the time of day, so a Mac that was off costs the customers nothing.
public struct StepClock: Codable, Equatable, Sendable {
    /// One more minute for choosing photos, once per visit. The owner decided this on 26/12.
    public static let extraSeconds = 60
    /// Paying for more photos and taking them stops the clock, each for at most this long.
    public static let longestPause = 120
    /// From here on the screens warn the customers.
    public static let warningSeconds = 20

    private let limits: [FlowStep: Int]
    private var passed: [FlowStep: Int] = [:]
    private var paused = 0
    public private(set) var hasExtra = false

    /// Shooting gets all the shooting time of the package. The other steps share the rest, and
    /// most of that is for choosing photos. The last screen comes on top.
    public init(_ package: PhotoPackage, journey: Journey = .standard) {
        var limits: [FlowStep: Int] = [
            .frame: 60, .background: 60, .character: 30, .addons: 60, .consent: 30,
        ]
        limits = limits.filter { journey.steps.contains($0.key) }
        limits[.select] = package.selectMinutes * 60 - limits.values.reduce(0, +)
        limits[.shoot] = package.shootMinutes * 60
        limits[.done] = 60
        self.limits = limits
    }

    /// `nil` for a step without a limit.
    public func left(in step: FlowStep) -> Int? {
        limits[step].map { max($0 - passed[step, default: 0], 0) }
    }

    public func isOver(_ step: FlowStep) -> Bool { left(in: step) == 0 }
    var isPauseOver: Bool { paused >= Self.longestPause }

    mutating func tick(_ step: FlowStep) {
        passed[step, default: 0] += 1
    }

    mutating func pause() {
        paused += 1
    }

    /// The money is there, and taking the photos may stop the clock as long again.
    mutating func startNewPause() {
        paused = 0
    }

    mutating func giveExtra() {
        guard !hasExtra, let limit = limits[.select] else { return }
        hasExtra = true
        passed[.select] = limit - Self.extraSeconds
    }
}
