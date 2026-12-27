import Testing
@testable import BoothCore

struct StepClockTests {
    private static let strip = SheetLayout(
        format: 1, id: "strip", version: 1, name: .init(vi: "a", en: "a"), width: 1200,
        height: 1800,
        boxes: (0..<4).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
        cuts: [600])

    /// 5 minutes to shoot, 7 for the rest, 8 photos, 4 of them on the sheet.
    private func visit(_ package: String = "cap-doi", countdown: Int = 3) -> FlowModel {
        let flow = FlowModel(mode: .shop, layouts: [Self.strip], countdownSeconds: countdown)
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        flow.open(
            with: Ticket(
                sessionID: "ses_1", package: PhotoPackage.with(id: package)!, people: 2,
                language: .vi))
        return flow
    }

    /// The seconds go by, with a camera that always works.
    private func wait(_ seconds: Int, _ flow: FlowModel) {
        for _ in 0..<seconds {
            flow.tick()
            if flow.choices.shoot.isBusy { flow.choices.shoot.tick() }
            if flow.choices.shoot.phase == .taking { flow.finishPhoto(taken: true) }
        }
    }

    private func shoot(_ count: Int, _ flow: FlowModel) {
        for _ in 0..<count {
            flow.startShot()
            while flow.choices.shoot.phase != .taking { flow.choices.shoot.tick() }
            flow.finishPhoto(taken: true)
        }
    }

    private func atSelect(photos: Int = 6) -> FlowModel {
        let flow = visit()
        while flow.step != .shoot { flow.goForward() }
        shoot(photos, flow)
        flow.goForward()
        #expect(flow.step == .select && flow.secondsLeft == 180)
        return flow
    }

    @Test(arguments: PhotoPackage.all)
    func theStepsTogetherTakeTheMinutesThatWereSold(package: PhotoPackage) {
        let clock = StepClock(package)
        let steps: [FlowStep] = [
            .frame, .background, .character, .shoot, .select, .addons, .consent,
        ]
        let total = steps.compactMap { clock.left(in: $0) }.reduce(0, +)
        #expect(total == (package.shootMinutes + package.selectMinutes) * 60)
        #expect(clock.left(in: .shoot) == package.shootMinutes * 60)
        #expect(clock.left(in: .select)! >= 180)
        #expect(clock.left(in: .ticket) == nil, "nobody hurries before the ticket")
    }

    @Test func everyStepHasItsOwnTime() {
        let flow = visit()
        wait(20, flow)
        flow.goForward()
        #expect(flow.step == .background && flow.secondsLeft == 60)
        wait(5, flow)
        flow.goBack()
        #expect(flow.step == .frame && flow.secondsLeft == 40, "going back gives no new time")

        wait(19, flow)
        #expect(flow.timeNotice == nil)
        wait(1, flow)
        #expect(flow.timeNotice == .almostOver && flow.secondsLeft == 20)
        wait(20, flow)
        #expect(flow.step == .background && flow.secondsLeft == 55)
        #expect(!flow.canGoBack, "the time for the frame is up")
        #expect(flow.layout == Self.strip)
    }

    /// Everybody left the booth. It takes the photos, prints them and is free again.
    @Test func withoutASinglePressThePhotosAreTakenAndPrinted() {
        let flow = visit()
        var steps = [flow.step]
        var picks: [Int] = []
        var seconds = 0
        while !flow.isFirst && seconds < 2000 {
            wait(1, flow)
            seconds += 1
            if flow.step != steps.last { steps.append(flow.step) }
            if flow.choices.select.isConfirmed { picks = flow.choices.select.numbers }
            #expect(flow.choices.consent == ConsentAnswers())
        }
        #expect(
            steps == [
                .frame, .background, .character, .shoot, .select, .addons, .consent, .done,
                .ticket,
            ])
        #expect(picks == [1, 2, 3, 4])
        // 7 minutes, the minute on top, the last screen and eight photos of three seconds.
        #expect((560...570).contains(seconds), "\(seconds)")
        #expect(flow.choices == Choices())
    }

    @Test func aNumberOfPhotosNeedsNoSecondClock() {
        let flow = visit()
        while flow.step != .shoot { flow.goForward() }
        wait(23, flow)
        #expect(flow.step == .shoot && flow.choices.shoot.count == 7)
        #expect(flow.secondsLeft == nil && flow.timeNotice == nil)
        wait(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 8 && flow.secondsLeft == 180)
    }

    /// 7 minutes, and nobody counts the photos.
    @Test func withoutALimitTheMachineShootsUntilTheTimeIsUp() {
        let flow = visit("vip-dem", countdown: 25)
        while flow.step != .shoot { flow.goForward() }
        wait(410, flow)
        #expect(flow.secondsLeft == 10 && flow.timeNotice == .almostOver)
        wait(10, flow)
        #expect(flow.step == .shoot && flow.choices.shoot.isBusy, "a countdown ends with its photo")
        wait(5, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 17)
        #expect(!flow.canGoBack && !flow.canShootMore)
    }

    /// The camera was away for five minutes. Only the sheet still counts.
    @Test func afterTheTimeTheMachineTakesOnlyThePhotosThatAreMissing() {
        let flow = visit()
        while flow.step != .shoot { flow.goForward() }
        shoot(3, flow)
        for _ in 0..<300 { flow.tick() }
        #expect(flow.step == .shoot && flow.choices.shoot.isBusy && flow.timeNotice == .machineShoots)
        #expect(flow.secondsLeft == 0)
        wait(3, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 4)
        #expect(!flow.canGoBack && !flow.canShootMore, "no more shooting, though 4 poses are left")
    }

    @Test func aBrokenCameraIsTriedAgain() {
        let flow = visit()
        while flow.step != .shoot { flow.goForward() }
        for _ in 0..<300 { flow.tick() }
        for _ in 1...3 {
            #expect(flow.choices.shoot.isBusy)
            while flow.choices.shoot.phase != .taking { flow.choices.shoot.tick() }
            flow.finishPhoto(taken: false)
            #expect(flow.step == .shoot && flow.choices.shoot.count == 0)
            flow.tick()
        }
        wait(30, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 4)
    }

    @Test func choosingGetsOneMoreMinuteAndThenTheRestIsFilledIn() {
        let flow = atSelect()
        flow.togglePhoto(5)
        flow.togglePhoto(2)
        wait(179, flow)
        #expect(flow.secondsLeft == 1 && flow.timeNotice == .almostOver)
        wait(1, flow)
        #expect(flow.step == .select && flow.secondsLeft == 60 && flow.timeNotice == .extraMinute)
        #expect(flow.canGoBack, "there is shooting time left")
        wait(59, flow)
        #expect(flow.step == .select && !flow.choices.select.isConfirmed)
        wait(1, flow)
        #expect(flow.step == .addons && flow.choices.select.isConfirmed)
        #expect(flow.choices.select.numbers == [5, 2, 1, 3], "their own choice comes first")
    }

    @Test func aSheetThatCannotBeSavedIsNotTriedForever() {
        let flow = atSelect()
        wait(240, flow)
        #expect(flow.step == .addons)
        flow.sheetFailed()
        wait(100, flow)
        #expect(flow.step == .select && !flow.choices.select.isConfirmed)
        #expect(flow.canContinue)
        flow.goForward()
        #expect(flow.step == .addons && flow.choices.select.isConfirmed)
    }

    private func ask(_ flow: FlowModel) {
        let three = Reshoot(id: "reshoot_3", priceVnd: 20_000, shots: 3)
        flow.choices.reshoot.offers = [three]
        flow.openReshoot()
        flow.choices.reshoot.wanted = three
        flow.goForward()
        #expect(flow.choices.reshoot.order == .asking)
    }

    /// They left, paid, and are back.
    private func buy(_ flow: FlowModel) throws {
        ask(flow)
        let visit = try #require(flow.visitToSetAside)
        let photos = flow.choices.shoot.count
        flow.leave(toPay: 20_000)
        wait(5, flow)
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.press(.closeNotice)
        flow.goForward()
        #expect(flow.comeBack(to: visit, photoCount: photos, reshootShots: 3))
        flow.reopen(photoCount: photos)
    }

    @Test func payingForMorePhotosAndTakingThemCostsNoTime() throws {
        let flow = atSelect()
        try buy(flow)
        #expect(flow.step == .shoot && flow.secondsLeft == nil)
        wait(8, flow)
        #expect(flow.choices.shoot.extraLeft == 1 && flow.secondsLeft == nil)
        wait(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 9 && flow.secondsLeft == 180)
    }

    @Test func aServerThatNeverAnswersDoesNotHoldTheBooth() {
        let flow = atSelect()
        ask(flow)
        wait(StepClock.longestPause, flow)
        #expect(flow.secondsLeft == 180)
        wait(180 + 60, flow)
        #expect(flow.step == .addons && flow.choices.select.numbers == [1, 2, 3, 4])
        #expect(flow.visitToSetAside == nil, "the sheet is at the printer")
    }

    @Test func boughtPhotosAreTakenEvenIfNobodyPresses() throws {
        let flow = atSelect()
        try buy(flow)
        flow.goForward()
        #expect(flow.step == .select && flow.choices.shoot.extraLeft == 3, "they walked past them")
        wait(240, flow)
        #expect(flow.step == .shoot)
        wait(9, flow)
        #expect(flow.step == .select && flow.choices.shoot.extraLeft == 0)
        wait(1, flow)
        #expect(flow.choices.shoot.count == 9 && flow.choices.shoot.extraLeft == 0)
        #expect(flow.choices.select.isConfirmed)
    }

    @Test func extrasThatWereNotOrderedAreNotSold() {
        let flow = atSelect()
        for number in 1...4 { flow.togglePhoto(number) }
        flow.goForward()
        flow.choices.addons.offer = .open(.sample)
        flow.choices.addons.changeExtraPrints(by: 1)
        #expect(flow.nextPress == .order)
        wait(60, flow)
        #expect(flow.step == .consent && flow.choices.addons.payment.order == .choosing)
    }

    @Test func anOrderOnItsWayIsWaitedFor() {
        let flow = atSelect()
        for number in 1...4 { flow.togglePhoto(number) }
        flow.goForward()
        flow.choices.addons.offer = .open(.sample)
        flow.choices.addons.changeExtraPrints(by: 1)
        wait(59, flow)
        flow.goForward()
        #expect(flow.choices.addons.payment.order == .asking)
        wait(5, flow)
        #expect(flow.step == .addons)
        flow.choices.addons.payment.fail()
        wait(1, flow)
        #expect(flow.step == .consent)
    }

    @Test func tryingTheAppHasTheClockOfTheSamplePackage() {
        let flow = FlowModel(layouts: [Self.strip])
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        wait(500, flow)
        #expect(flow.step == .ticket && flow.secondsLeft == nil)
        flow.goForward()
        #expect(flow.secondsLeft == 60)
        flow.jump(to: .shoot)
        #expect(flow.choices.clock?.left(in: .shoot) == 300)
    }
}
