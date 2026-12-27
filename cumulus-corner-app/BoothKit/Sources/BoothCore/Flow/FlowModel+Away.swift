/// What customers read when they leave to pay for more photos. Their visit waits on this Mac, and
/// the booth is free for others.
public struct AwayNotice: Codable, Equatable, Sendable {
    /// It goes away by itself after this time.
    public static let seconds = 30

    public let totalVnd: Int
    public let language: Language
    var secondsLeft = AwayNotice.seconds
}

/// Paying at the counter for more photos, and coming back.
extension FlowModel {
    /// What has to be on disk before the customers leave. `nil` while no order for more photos is
    /// on its way.
    public var visitToSetAside: SavedVisit? {
        guard step == .select, choices.reshoot.order == .asking else { return nil }
        var choices = choices
        choices.reshoot.close()
        return SavedVisit(step: step, choices: choices)
    }

    /// The order is at the counter and the visit is on disk.
    public func leave(toPay totalVnd: Int) {
        guard visitToSetAside != nil else { return }
        let language = language
        jump(to: journey.first)
        awayNotice = AwayNotice(totalVnd: totalVnd, language: language)
    }

    /// The ticket code belongs to customers who are back from the counter. False when their visit
    /// cannot go on here.
    public func comeBack(to visit: SavedVisit, photoCount: Int, reshootShots: Int) -> Bool {
        guard step == .ticket, choices.ticket.check == .asking, journey.steps.contains(visit.step)
        else { return false }
        interrupted = InterruptedVisit(
            visit: visit, photoCount: photoCount, answer: .goOn, isStillHere: true,
            reshootShots: reshootShots)
        return true
    }
}
