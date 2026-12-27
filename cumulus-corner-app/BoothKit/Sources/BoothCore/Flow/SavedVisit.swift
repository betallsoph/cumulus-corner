/// A visit as it is kept on disk, so it can go on after the app or the Mac went down, or after the
/// customers were at the counter.
public struct SavedVisit: Codable, Equatable, Sendable {
    /// Raise it when an old visit would still open but mean something else.
    public static let format = 1

    let step: FlowStep
    let choices: Choices
}

/// A visit that was going on when the app or the Mac went down, or that the customers left to pay for
/// more photos.
public struct InterruptedVisit: Codable, Equatable, Sendable {
    public enum Answer: String, Codable, Sendable {
        case goOn
        /// Print what the package has and end the visit.
        case finish
    }

    /// After this many seconds nobody is asked any more, and the machine finishes the visit. The
    /// owner decided this on 26/12.
    public static let longestAway = 30 * 60

    let visit: SavedVisit
    /// How many photos are on disk.
    public let photoCount: Int
    /// `nil` while the question is on the screen.
    public internal(set) var answer: Answer?
    /// The server said that the visit still belongs to this booth.
    var isStillHere = false
    /// Paid at the counter while they were away.
    var reshootShots = 0

    /// `nil` while trying the app without a server.
    public var ticket: Ticket? { visit.choices.ticket.ticket }
    public var language: Language { ticket?.language ?? .vi }
    /// The sheet is chosen already. It gets printed whatever the answer is.
    public var isConfirmed: Bool { visit.choices.select.isConfirmed }
    /// Staff may have opened the ticket again for another booth while this one was down. Then the
    /// customers get their photos there, so nothing is finished here before the server was asked.
    var mayEndAlone: Bool { ticket == nil || isStillHere }
}

extension FlowModel {
    /// What has to be on disk now. `nil` before the ticket is in.
    public var savedVisit: SavedVisit? {
        choices.clock == nil ? nil : SavedVisit(step: step, choices: choices)
    }

    /// False when the visit cannot go on here: another version of the app had other steps, or it
    /// was started with a real ticket and this is only a try, or the other way round.
    public func ask(about visit: SavedVisit, photoCount: Int) -> Bool {
        guard isFirst, journey.steps.contains(visit.step),
            (visit.choices.ticket.ticket == nil) == (mode == .tryOut)
        else { return false }
        interrupted = InterruptedVisit(visit: visit, photoCount: photoCount)
        // On the last screen there is nothing left to decide.
        if journey.next(after: visit.step) == nil { answer(.finish) }
        return true
    }

    /// What the server says about the ticket while the question is on the screen. A visit that went
    /// on in another booth is over here.
    public func settleInterrupted(isReopened: Bool) {
        guard interrupted?.answer == nil else { return }
        if isReopened { interrupted = nil } else { interrupted?.isStillHere = true }
    }

    /// Nobody answered for too long.
    public func finishInterrupted() {
        if interrupted?.mayEndAlone == true { answer(.finish) }
    }

    /// The first answer counts.
    public func answer(_ answer: InterruptedVisit.Answer) {
        if interrupted?.answer == nil { interrupted?.answer = answer }
    }

    /// The photos are loaded again, and this many could be read. The clock goes on where it was.
    public func reopen(photoCount found: Int) {
        guard let interrupted, let answer = interrupted.answer else { return }
        self.interrupted = nil
        choices = interrupted.visit.choices
        choices.shoot.settle(photos: found)
        switch answer {
        case .goOn:
            goOn(at: interrupted.visit.step)
            if interrupted.reshootShots > 0 { startReshoot(interrupted.reshootShots) }
        case .finish: finishAlone()
        }
    }

    private func goOn(at step: FlowStep) {
        guard !choices.select.isConfirmed else { return jump(to: step) }
        choices.select.drop(after: choices.shoot.count)
        // A photo that is gone has to be taken again.
        jump(to: step == .select && choices.shoot.count < photoCount ? .shoot : step)
    }

    private func finishAlone() {
        if !choices.select.isConfirmed {
            guard choices.shoot.count > 0 else { return jump(to: journey.first) }
            choices.select.drop(after: choices.shoot.count)
            choices.select.fillAndRepeat(from: choices.shoot.count, limit: photoCount)
            choices.select.confirm()
        }
        jump(to: journey.last)
    }
}
