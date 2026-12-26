/// The game: copy the pose on the screen, and the booth does not wait for the whole countdown.
/// Nobody has to win it, since the countdown ends with a photo anyway.
extension FlowModel {
    /// So many good looks in a row, because one alone may be a mistake.
    static let looksInARow = 2
    /// After every photo the customers get at least this long to move.
    static let restSeconds = 3

    /// In the order they were pressed. None: no game.
    public var chosenPoses: [Pose] {
        guard has(.poseGame) else { return [] }
        return choices.character.poseIDs.compactMap { id in Pose.all.first { $0.id == id } }
    }

    /// The one to copy now. Every photo gets the next one, and then they start again.
    public var pose: Pose? {
        let poses = chosenPoses
        return poses.isEmpty ? nil : poses[choices.shoot.count % poses.count]
    }

    public var isPoseCopied: Bool { (poseScore ?? 0) >= Pose.goodEnough }

    /// The app looks for arms only then.
    public var wantsPose: Bool { step == .shoot && pose != nil }

    /// The app looked at the customers.
    public func saw(_ bodies: [Body]) {
        guard wantsPose, let pose, case .counting(let left) = choices.shoot.phase else {
            return forgetPose()
        }
        let score = pose.score(of: bodies)
        poseScore = score
        guard left <= countdownSeconds - Self.restSeconds, score >= Pose.goodEnough else {
            return goodLooks = 0
        }
        goodLooks += 1
        if goodLooks >= Self.looksInARow { choices.shoot.hurry() }
    }

    func forgetPose() {
        poseScore = nil
        goodLooks = 0
    }
}
