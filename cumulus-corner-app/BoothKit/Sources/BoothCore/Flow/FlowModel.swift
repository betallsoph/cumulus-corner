import Observation

/// What both windows show: the current step and what was pressed so far. Nothing is sent or
/// paid, and no step has a time limit yet.
@Observable
public final class FlowModel {
    public let journey: Journey
    /// The frames a customer can choose from.
    public let layouts: [SheetLayout]
    public let countdownSeconds: Int
    public private(set) var step: FlowStep
    public var choices = Choices()

    public init(
        journey: Journey = .standard, layouts: [SheetLayout] = [],
        countdownSeconds: Int = Shooting.countdownSeconds
    ) {
        self.journey = journey
        self.layouts = layouts
        self.countdownSeconds = countdownSeconds
        step = journey.first
    }

    public var isFirst: Bool { step == journey.first }
    public var isLast: Bool { journey.next(after: step) == nil }
    public var canGoBack: Bool { !isFirst && !choices.shoot.isBusy }

    public var canContinue: Bool {
        switch step {
        case .ticket: choices.ticket.isComplete
        case .shoot: !choices.shoot.isBusy && choices.shoot.count >= photoCount
        case .select: choices.select.numbers.count == photoCount
        default: true
        }
    }

    public var layout: SheetLayout? {
        layouts.first { $0.id == choices.frame.layoutID } ?? layouts.first
    }

    /// How many photos the chosen frame needs.
    public var photoCount: Int { layout?.photoCount ?? 0 }

    public func chooseFrame(_ layout: SheetLayout) {
        choices.frame.layoutID = layout.id
        choices.select.keepFirst(layout.photoCount)
    }

    public func pressShoot() {
        choices.shoot.press(countdown: countdownSeconds)
    }

    public func togglePhoto(_ number: Int) {
        choices.select.toggle(number, limit: photoCount)
    }

    /// After the last step a new visit begins.
    public func goForward() {
        guard canContinue else { return }
        jump(to: journey.next(after: step) ?? journey.first)
    }

    public func goBack() {
        guard canGoBack, let previous = journey.previous(before: step) else { return }
        jump(to: previous)
    }

    /// Reaching the first screen again clears everything. A step outside this journey is ignored.
    public func jump(to target: FlowStep) {
        guard journey.steps.contains(target) else { return }
        step = target
        choices.shoot.cancel()
        if isFirst { choices = Choices() }
    }
}
