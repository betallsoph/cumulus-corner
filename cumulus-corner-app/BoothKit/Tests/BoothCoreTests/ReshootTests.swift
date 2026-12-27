import Testing
@testable import BoothCore

struct ReshootTests {
    private static let one = Reshoot(id: "reshoot_1", priceVnd: 15_000, shots: 1)
    private static let three = Reshoot(id: "reshoot_3", priceVnd: 20_000, shots: 3)

    private static let layouts = [
        SheetLayout(
            format: 1, id: "strip", version: 1, name: .init(vi: "a", en: "a"), width: 1200,
            height: 1800,
            boxes: (0..<4).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
            cuts: [600])
    ]

    private func shoot(_ count: Int, _ flow: FlowModel) {
        for _ in 0..<count {
            flow.startShot()
            flow.finishPhoto(taken: true)
        }
    }

    /// A visit with 8 poses and a ticket at the choosing step, where the prices are known.
    private func atSelect(photos: Int = 8) -> FlowModel {
        let flow = FlowModel(mode: .shop, layouts: Self.layouts, countdownSeconds: 0)
        enter(flow, "ses_1")
        flow.jump(to: .shoot)
        shoot(photos, flow)
        flow.goForward()
        #expect(flow.step == .select && !flow.canBuyReshoot, "no prices, no button")
        flow.choices.reshoot.offers = [Self.one, Self.three]
        return flow
    }

    private func type(_ flow: FlowModel) {
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
    }

    private func enter(_ flow: FlowModel, _ session: String) {
        type(flow)
        flow.open(
            with: Ticket(
                sessionID: session, package: PhotoPackage.with(id: "cap-doi")!, people: 2,
                language: .en))
    }

    /// The app keeps the visit, and the customers go to the counter.
    private func leave(_ flow: FlowModel, for wanted: Reshoot) throws -> SavedVisit {
        flow.openReshoot()
        flow.choices.reshoot.wanted = wanted
        #expect(flow.nextPress == .order && flow.canContinue)
        flow.goForward()
        #expect(flow.choices.reshoot.order == .asking && !flow.canContinue && !flow.canGoBack)
        let visit = try #require(flow.visitToSetAside)
        flow.leave(toPay: wanted.priceVnd)
        return visit
    }

    /// They enter their old code, and the app has loaded their photos.
    private func comeBack(_ flow: FlowModel, to visit: SavedVisit, photos: Int = 8, shots: Int) {
        type(flow)
        #expect(flow.comeBack(to: visit, photoCount: photos, reshootShots: shots))
        #expect(flow.interrupted?.answer == .goOn, "nobody is asked")
        flow.reopen(photoCount: photos)
    }

    @Test func theyPayOutsideComeBackAndChooseFromAllPhotos() throws {
        let flow = atSelect()
        for number in 1...4 { flow.togglePhoto(number) }
        let left = flow.choices.clock?.left(in: .select)
        let visit = try leave(flow, for: Self.three)
        #expect(flow.isFirst && flow.ticket == nil && flow.savedVisit == nil, "the booth is free")
        #expect(flow.awayNotice?.totalVnd == 20_000 && flow.awayNotice?.language == .en)

        comeBack(flow, to: visit, shots: 3)
        #expect(flow.step == .shoot && !flow.isBuyingReshoot && flow.choices.shoot.extraLeft == 3)
        #expect(flow.ticket?.sessionID == "ses_1" && flow.awayNotice == nil)
        flow.startShot()
        flow.finishPhoto(taken: false)
        #expect(flow.choices.shoot.extraLeft == 3, "a failed photo costs nothing")
        shoot(2, flow)
        #expect(flow.step == .shoot && flow.choices.shoot.extraLeft == 1)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 11)
        #expect(flow.choices.select.numbers == [1, 2, 3, 4], "the old choice is still there")
        #expect(flow.choices.clock?.left(in: .select) == left, "being away cost no time")
        flow.togglePhoto(4)
        flow.togglePhoto(11)
        #expect(flow.choices.select.numbers == [1, 2, 3, 11] && flow.nextPress == .printSheet)

        #expect(!flow.canBuyReshoot, "once per visit")
        flow.openReshoot()
        #expect(!flow.isBuyingReshoot)
        flow.goBack()
        #expect(flow.step == .shoot && !flow.choices.shoot.canStart)
        #expect(flow.choices.shoot.allowed == 11)
    }

    @Test func othersUseTheBoothMeanwhile() throws {
        let flow = atSelect()
        flow.togglePhoto(8)
        let visit = try leave(flow, for: Self.one)

        enter(flow, "ses_2")
        #expect(flow.awayNotice == nil && flow.choices.reshoot.offers.isEmpty)
        #expect(flow.choices.shoot.count == 0 && flow.choices.select.numbers.isEmpty)
        #expect(!flow.comeBack(to: visit, photoCount: 8, reshootShots: 1), "somebody is in there")
        #expect(flow.interrupted == nil && flow.ticket?.sessionID == "ses_2")

        flow.jump(to: .ticket)
        comeBack(flow, to: visit, shots: 1)
        #expect(flow.ticket?.sessionID == "ses_1" && flow.choices.select.numbers == [8])
        #expect(flow.step == .shoot && flow.choices.shoot.extraLeft == 1)
    }

    /// The counter took no money, for example because they changed their mind.
    @Test func whoeverComesBackWithoutAnOrderChoosesFromTheOldPhotos() throws {
        let flow = atSelect()
        let visit = try leave(flow, for: Self.one)
        comeBack(flow, to: visit, shots: 0)
        #expect(flow.step == .select && !flow.isBuyingReshoot && flow.choices.shoot.extra == 0)
        #expect(flow.choices.reshoot.order == .choosing && flow.canBuyReshoot)
    }

    @Test func aPhotoThatGotLostIsTakenAgain() throws {
        let flow = atSelect(photos: 4)
        let visit = try leave(flow, for: Self.one)
        comeBack(flow, to: visit, photos: 3, shots: 1)
        #expect(flow.step == .shoot && flow.choices.shoot.count == 3)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 4)
        #expect(flow.choices.shoot.allowed == 9, "8 of the package and the one they paid for")
    }

    @Test func whatThePackageStillGivesIsNotLost() throws {
        let flow = atSelect(photos: 6)
        let visit = try leave(flow, for: Self.one)
        comeBack(flow, to: visit, photos: 6, shots: 1)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 7)
        flow.goBack()
        shoot(5, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 9)
    }

    @Test func aPackageWithoutALimitGetsMoreToo() {
        var shoot = Shooting(poses: nil)
        for _ in 0..<Shooting.mostPhotos {
            shoot.start(countdown: 0)
            shoot.finish(photoTaken: true)
        }
        #expect(!shoot.canStart)
        shoot.add(1)
        #expect(shoot.canStart && shoot.allowed == nil)
    }

    @Test func theCustomersCanGoBackWithoutOrdering() {
        let flow = atSelect()
        flow.openReshoot()
        #expect(flow.isBuyingReshoot && !flow.canContinue, "nothing is chosen yet")
        #expect(flow.visitToSetAside == nil)
        flow.choices.reshoot.wanted = Self.one
        #expect(flow.canContinue)
        flow.goBack()
        #expect(flow.step == .select && !flow.isBuyingReshoot && flow.canBuyReshoot)
        for number in 1...4 { flow.togglePhoto(number) }
        flow.goForward()
        #expect(flow.step == .addons && flow.choices.shoot.extra == 0 && !flow.canBuyReshoot)
    }

    @Test func anOrderTheServerDidNotTakeKeepsThemInTheBooth() throws {
        let flow = atSelect()
        flow.openReshoot()
        flow.choices.reshoot.wanted = Self.one
        flow.goForward()
        flow.choices.reshoot.fail()
        #expect(flow.choices.reshoot.order == .failed && flow.canContinue && flow.canGoBack)
        flow.leave(toPay: 15_000)
        #expect(flow.step == .select && flow.awayNotice == nil)
        flow.goForward()
        #expect(flow.visitToSetAside != nil, "they can press again")
    }

    @Test func leavingEarlyKeepsWhatWasPaid() throws {
        let flow = atSelect()
        comeBack(flow, to: try leave(flow, for: Self.three), shots: 3)
        shoot(1, flow)
        flow.goForward()
        #expect(flow.step == .select && flow.choices.shoot.extraLeft == 2)
        flow.goBack()
        shoot(2, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 11)
    }

    // MARK: The notice

    @Test func theNoticeGoesAwayByItselfOrWithAPress() throws {
        let flow = atSelect()
        _ = try leave(flow, for: Self.one)
        flow.press(.type(1))
        #expect(flow.choices.ticket.digits.isEmpty, "first they read it")
        for _ in 1..<AwayNotice.seconds { flow.tick() }
        #expect(flow.awayNotice != nil)
        flow.tick()
        #expect(flow.awayNotice == nil && flow.step == .ticket)

        let other = atSelect()
        _ = try leave(other, for: Self.one)
        other.press(.closeNotice)
        #expect(other.awayNotice == nil)
        other.press(.type(1))
        #expect(other.choices.ticket.digits == "1")
    }

    // MARK: Codes that do not lead back

    @Test(arguments: [TicketEntry.Check.reshootNotPaid, .otherBooth, .visitGone])
    func theNextCustomersDoNotSeeTheCodeOfSomebodyElse(reason: TicketEntry.Check) {
        let flow = FlowModel(mode: .shop, layouts: Self.layouts)
        type(flow)
        flow.choices.ticket.refuse(reason)
        #expect(flow.choices.ticket.check == reason && flow.choices.ticket.digits.isEmpty)
        #expect(flow.step == .ticket && !flow.canContinue)
    }

    /// As with the extras: the prices are shown, and nothing is sent.
    @Test func withoutAServerTheShotsAreSimplyThere() {
        let flow = FlowModel(layouts: Self.layouts, countdownSeconds: 0)
        flow.jump(to: .shoot)
        shoot(4, flow)
        flow.goForward()
        flow.openReshoot()
        #expect(flow.choices.reshoot.offers == AddonPrices.sample.reshoots)
        flow.choices.reshoot.wanted = Self.one
        #expect(flow.nextPress == .goOn)
        flow.goForward()
        #expect(flow.step == .shoot)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 5 && !flow.canBuyReshoot)
    }
}
