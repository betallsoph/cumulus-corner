import Observation

/// What both windows show: the current step and what was pressed so far. Nothing is timed,
/// saved, sent or paid.
@Observable
public final class FlowModel {
    public let journey: Journey
    public private(set) var step: FlowStep
    public var choices = Choices()

    public init(journey: Journey = .standard) {
        self.journey = journey
        step = journey.first
    }

    public var isFirst: Bool { step == journey.first }
    public var isLast: Bool { journey.next(after: step) == nil }
    public var canContinue: Bool { step != .ticket || choices.ticket.isComplete }

    /// After the last step a new visit begins.
    public func goForward() {
        guard canContinue else { return }
        jump(to: journey.next(after: step) ?? journey.first)
    }

    public func goBack() {
        if let previous = journey.previous(before: step) { jump(to: previous) }
    }

    /// Reaching the first screen again clears everything. A step outside this journey is ignored.
    public func jump(to target: FlowStep) {
        guard journey.steps.contains(target) else { return }
        step = target
        if isFirst { choices = Choices() }
    }
}
