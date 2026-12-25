/// Press, countdown, photo. The clock and the camera live outside.
public struct Shooting: Equatable, Sendable {
    public enum Phase: Equatable, Sendable {
        case ready
        /// Seconds left.
        case counting(Int)
        case taking
    }

    /// Sample package "Đà Lạt Cặp Đôi".
    public static let samplePoses = 8
    /// Not decided yet.
    public static let countdownSeconds = 5
    /// Also for a package without a limit: every photo stays in memory until the visit ends.
    public static let mostPhotos = 40

    /// How many the package allows. `nil`: no number to show.
    public let poses: Int?

    public private(set) var phase = Phase.ready
    /// Photos taken so far. They are numbered from 1.
    public private(set) var count = 0
    /// The last press gave no photo. It does not cost a pose.
    public private(set) var hasFailed = false

    public init(poses: Int? = Shooting.samplePoses) {
        self.poses = poses
    }

    public var isBusy: Bool { phase != .ready }
    public var canPress: Bool { !isBusy && count < poses ?? Self.mostPhotos }

    public mutating func press(countdown seconds: Int = Shooting.countdownSeconds) {
        guard canPress else { return }
        hasFailed = false
        phase = seconds > 0 ? .counting(seconds) : .taking
    }

    /// One second went by.
    public mutating func tick() {
        guard case .counting(let left) = phase else { return }
        phase = left > 1 ? .counting(left - 1) : .taking
    }

    public mutating func finish(photoTaken: Bool) {
        guard phase == .taking else { return }
        phase = .ready
        hasFailed = !photoTaken
        if photoTaken { count += 1 }
    }

    /// The customer went somewhere else in the middle of a countdown.
    public mutating func cancel() {
        phase = .ready
    }
}
