import Observation

/// What both windows show: the current step and what was pressed so far. The camera, the server
/// and whatever counts the seconds live outside.
@Observable
public final class FlowModel {
    /// What the big button of the panel does now.
    public enum NextPress: Equatable, Sendable {
        case goOn
        case checkTicket
        /// The choice is final and the sheet goes to the printer.
        case printSheet
        case order
    }

    public let journey: Journey
    public let booth: BoothIdentity
    public let mode: BoothMode
    /// The frames that come with the app.
    public let layouts: [SheetLayout]
    /// What the customers can stand in front of, besides the booth's own backdrop. Empty when
    /// this Mac cannot do it.
    public var scenes: [BackgroundScene] = []
    public let countdownSeconds: Int
    public private(set) var step: FlowStep
    public var choices = Choices()
    /// Asked before anything else: does this visit go on?
    public internal(set) var interrupted: InterruptedVisit?
    private var presses = 0

    public init(
        journey: Journey = .standard, booth: BoothIdentity = BoothIdentity(number: 1),
        mode: BoothMode = .tryOut, layouts: [SheetLayout] = [],
        countdownSeconds: Int = Shooting.countdownSeconds
    ) {
        self.journey = journey
        self.booth = booth
        self.mode = mode
        self.layouts = layouts
        self.countdownSeconds = countdownSeconds
        step = journey.first
    }

    /// `nil` while trying the app without a server.
    public var ticket: Ticket? { choices.ticket.ticket }
    public var language: Language { ticket?.language ?? .vi }

    public var isFirst: Bool { step == journey.first }
    public var isLast: Bool { journey.next(after: step) == nil }

    /// With a real ticket some doors close behind the customers: the code works only once, a
    /// sheet at the printer cannot change, and the last screen ends the visit. A step whose time
    /// is up stays closed, unless photos that were bought still have to be taken there.
    public var canGoBack: Bool {
        if isBuyingReshoot { return true }
        guard !choices.shoot.isBusy, let previous = journey.previous(before: step) else {
            return false
        }
        if let clock = choices.clock, choices.shoot.extraLeft == 0 {
            guard !clock.isOver(step), !clock.isOver(previous) else { return false }
        }
        guard ticket != nil else { return true }
        return previous != journey.first && !isLast
            && !(previous == .select && choices.select.isConfirmed)
    }

    public var canContinue: Bool {
        switch step {
        case .ticket: mode != .brokenSettings && choices.ticket.canSend
        case .shoot: !choices.shoot.isBusy && choices.shoot.count >= photoCount
        case .select:
            isBuyingReshoot ? choices.reshoot.canOrder : choices.select.numbers.count == photoCount
        case .addons: ticket == nil || !choices.addons.isUnfinished
        default: true
        }
    }

    public var nextPress: NextPress {
        if step == .ticket { return mode == .tryOut ? .goOn : .checkTicket }
        guard ticket != nil else { return .goOn }
        if isBuyingReshoot { return .order }
        if step == .select && !choices.select.isConfirmed { return .printSheet }
        if step == .addons && choices.addons.canOrder { return .order }
        return .goOn
    }

    /// The frames on the paper of this package. All of them without a ticket.
    public var frames: [SheetLayout] {
        guard let paper = ticket?.package.paper else { return layouts }
        let fitting = layouts.filter { $0.isStrip == (paper == .strip) }
        return fitting.isEmpty ? layouts : fitting
    }

    public var layout: SheetLayout? {
        frames.first { $0.id == choices.frame.layoutID } ?? frames.first
    }

    /// How many photos the chosen frame needs.
    public var photoCount: Int { layout?.photoCount ?? 0 }

    public func chooseFrame(_ layout: SheetLayout) {
        guard !choices.select.isConfirmed else { return }
        choices.frame.layoutID = layout.id
        choices.select.keepFirst(layout.photoCount)
    }

    /// `nil` for the booth's own backdrop.
    public var scene: BackgroundScene? {
        scenes.first { $0.id == choices.background.sceneID }
    }

    public func pressShoot() {
        guard choices.shoot.canPress else { return }
        presses += 1
        choices.shoot.press(countdown: countdownSeconds)
    }

    /// The photo that is being taken, another number for every press. `isBusy` does not tell two
    /// photos apart when the second press comes right after the first photo. `nil`: none.
    public var currentShot: Int? { choices.shoot.isBusy ? presses : nil }

    public func togglePhoto(_ number: Int) {
        choices.select.toggle(number, limit: photoCount)
    }

    // MARK: More photos for money

    /// The offers cover the photos at the choosing step.
    public var isBuyingReshoot: Bool { choices.reshoot.isOpen }

    /// The package still has photos left, and time to take them.
    public var canShootMore: Bool {
        choices.shoot.canPress && choices.clock?.isOver(.shoot) != true
    }

    /// Never after the sheet went to the printer.
    public var canBuyReshoot: Bool {
        step == .select && !choices.select.isConfirmed && choices.reshoot.isForSale
    }

    public func openReshoot() {
        if canBuyReshoot { choices.reshoot.open() }
    }

    /// Money came in, maybe for an order the customers had walked away from. An order of another
    /// visit changes nothing here.
    public func reshootPaid(_ orderID: String, shots: Int) {
        guard choices.reshoot.payment.markPaid(orderID) else { return }
        startReshoot(shots)
    }

    /// Customers who went back further than choosing find the shots when they shoot again.
    private func startReshoot(_ shots: Int) {
        choices.reshoot.markBought()
        choices.shoot.add(shots)
        choices.clock?.startNewPause()
        if step == .select && !choices.select.isConfirmed { jump(to: .shoot) }
    }

    /// The camera is done. After the last photo that was bought the customers choose again.
    public func finishPhoto(taken: Bool) {
        let isReshoot = choices.shoot.extraLeft > 0
        choices.shoot.finish(photoTaken: taken)
        if isReshoot && choices.shoot.extraLeft == 0 && step == .shoot { goForward() }
    }

    // MARK: Moving

    /// After the last step a new visit begins.
    public func goForward() {
        guard canContinue else { return }
        switch nextPress {
        case .checkTicket: choices.ticket.ask()
        case .order where isBuyingReshoot: choices.reshoot.ask()
        case .order: choices.addons.ask()
        case .printSheet:
            choices.select.confirm()
            goToNextStep()
        case .goOn:
            // Without a ticket there is nobody to pay, so the shots are simply there.
            if isBuyingReshoot, let wanted = choices.reshoot.wanted {
                startReshoot(wanted.shots)
            } else {
                if step == .ticket { choices.clock = StepClock(.sample) }
                goToNextStep()
            }
        }
    }

    public func goBack() {
        guard canGoBack else { return }
        if isBuyingReshoot { return choices.reshoot.close() }
        guard let previous = journey.previous(before: step) else { return }
        jump(to: previous)
    }

    /// The code was right. The package decides the paper and the number of photos.
    public func open(with ticket: Ticket) {
        guard step == .ticket, choices.ticket.check == .asking else { return }
        choices.ticket.accept(ticket)
        choices.shoot = Shooting(poses: ticket.package.poses)
        choices.clock = StepClock(ticket.package)
        choices.addons.offer = .asking
        choices.reshoot.offers = []
        goToNextStep()
    }

    /// The sheet could not be saved. The customers choose again and press once more.
    public func sheetFailed() {
        guard choices.select.isConfirmed else { return }
        choices.select.fail()
        jump(to: .select)
    }

    func goToNextStep() {
        jump(to: journey.next(after: step) ?? journey.first)
    }

    /// Reaching the first screen again clears everything. A step outside this journey is ignored.
    public func jump(to target: FlowStep) {
        guard journey.steps.contains(target) else { return }
        interrupted = nil
        step = target
        choices.shoot.cancel()
        choices.reshoot.close()
        if isFirst { choices = Choices() }
    }
}
