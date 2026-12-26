/// Countdown, photo, and the next one. The clock and the camera live outside.
public struct Shooting: Codable, Equatable, Sendable {
    public enum Phase: Codable, Equatable, Sendable {
        case ready
        /// Seconds left.
        case counting(Int)
        case taking
    }

    /// Sample package "Đà Lạt Cặp Đôi".
    public static let samplePoses = 8
    /// Before every photo. That the booth shoots by itself was decided on 26/12, this number was
    /// not: about 10 seconds is what other photo booths take.
    public static let countdownSeconds = 10
    /// What is left of the countdown when the customers copied the pose sooner.
    public static let hurrySeconds = 3
    /// Also for a package without a limit: every photo stays in memory until the visit ends.
    public static let mostPhotos = 40

    /// How many the package allows. `nil`: no number to show.
    public let poses: Int?

    public private(set) var phase = Phase.ready
    /// Photos taken so far. They are numbered from 1.
    public private(set) var count = 0
    /// The last try gave no photo. It does not cost a pose, and the customers can read about it
    /// until the next one works.
    public private(set) var hasFailed = false
    /// Photos the customers bought on top of the package.
    public private(set) var extra = 0
    /// Those of them that are not taken yet. They go first, before what is left of the package.
    public private(set) var extraLeft = 0

    public init(poses: Int? = Shooting.samplePoses) {
        self.poses = poses
    }

    public var isBusy: Bool { phase != .ready }
    /// The package and what was bought. `nil`: no number to show.
    public var allowed: Int? { poses.map { $0 + extra } }
    public var canStart: Bool { !isBusy && count < (poses ?? Self.mostPhotos) + extra }

    public mutating func start(countdown seconds: Int = Shooting.countdownSeconds) {
        guard canStart else { return }
        phase = seconds > 0 ? .counting(seconds) : .taking
    }

    /// One second went by.
    public mutating func tick() {
        guard case .counting(let left) = phase else { return }
        phase = left > 1 ? .counting(left - 1) : .taking
    }

    /// Nobody has to wait any longer than a smile takes.
    mutating func hurry() {
        guard case .counting(let left) = phase, left > Self.hurrySeconds else { return }
        phase = .counting(Self.hurrySeconds)
    }

    public mutating func finish(photoTaken: Bool) {
        guard phase == .taking else { return }
        phase = .ready
        hasFailed = !photoTaken
        guard photoTaken else { return }
        count += 1
        if extraLeft > 0 { extraLeft -= 1 }
    }

    mutating func add(_ shots: Int) {
        extra += shots
        extraLeft += shots
    }

    /// After a restart the photos on disk count, whatever was saved last. One that was bought and
    /// is there does not have to be taken again.
    mutating func settle(photos: Int) {
        cancel()
        extraLeft = max(extraLeft - max(photos - count, 0), 0)
        count = photos
    }

    /// The customer went somewhere else in the middle of a countdown.
    public mutating func cancel() {
        phase = .ready
    }
}
