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

    private func enter(_ flow: FlowModel, _ session: String) {
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        flow.open(
            with: Ticket(
                sessionID: session, package: PhotoPackage.with(id: "cap-doi")!, people: 2,
                language: .vi))
    }

    private func buy(_ wanted: Reshoot, _ flow: FlowModel) {
        flow.openReshoot()
        flow.choices.reshoot.wanted = wanted
        #expect(flow.nextPress == .shootMore && flow.canContinue)
        flow.goForward()
        #expect(flow.step == .shoot && !flow.isBuyingReshoot)
    }

    @Test func theyShootAtOnceAndThenChooseAgain() {
        let flow = atSelect()
        for number in 1...4 { flow.togglePhoto(number) }
        buy(Self.three, flow)
        #expect(flow.choices.shoot.extraLeft == 3 && flow.owedReshoot == nil, "nothing is taken yet")
        flow.startShot()
        flow.finishPhoto(taken: false)
        #expect(flow.choices.shoot.extraLeft == 3, "a failed photo costs nothing")
        shoot(2, flow)
        #expect(flow.step == .shoot && flow.choices.shoot.extraLeft == 1)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 11)
        #expect(flow.choices.reshoot.photos == [9, 10, 11])
        #expect(flow.choices.select.numbers == [1, 2, 3, 4], "the old choice is still there")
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

    @Test func whatThePackageStillGivesIsNotLost() {
        let flow = atSelect(photos: 6)
        buy(Self.one, flow)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 7)
        flow.goBack()
        shoot(5, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 9)
        #expect(flow.choices.reshoot.photos == [7])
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

    @Test func lookingAtTheOffersCostsNothing() {
        let flow = atSelect()
        flow.openReshoot()
        #expect(flow.isBuyingReshoot && !flow.canContinue, "nothing is chosen yet")
        flow.choices.reshoot.wanted = Self.one
        flow.goBack()
        #expect(flow.step == .select && !flow.isBuyingReshoot && flow.canBuyReshoot)
        for number in 1...4 { flow.togglePhoto(number) }
        flow.goForward()
        #expect(flow.step == .addons && flow.choices.shoot.extra == 0 && flow.owedReshoot == nil)
        #expect(flow.unpaidVnd == nil)
    }

    @Test func leavingEarlyKeepsWhatWasBought() {
        let flow = atSelect()
        buy(Self.three, flow)
        shoot(1, flow)
        flow.goForward()
        #expect(flow.step == .select && flow.choices.shoot.extraLeft == 2)
        flow.goBack()
        shoot(2, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 11)
    }

    @Test func nobodyPaysForPhotosThatWereNeverTaken() {
        let flow = atSelect()
        buy(Self.one, flow)
        flow.goForward()
        for number in 1...4 { flow.togglePhoto(number) }
        flow.goForward()
        #expect(flow.step == .addons && flow.owedReshoot == nil && flow.billVnd == 0)
    }

    @Test func theNextCustomersOweNothing() {
        let flow = atSelect()
        buy(Self.one, flow)
        shoot(1, flow)
        flow.jump(to: .ticket)
        enter(flow, "ses_2")
        #expect(flow.choices.reshoot.offers.isEmpty && flow.owedReshoot == nil)
    }

    @Test func withoutAServerTheShotsAreSimplyThere() {
        let flow = FlowModel(layouts: Self.layouts, countdownSeconds: 0)
        flow.jump(to: .shoot)
        shoot(4, flow)
        flow.goForward()
        #expect(flow.choices.reshoot.offers == AddonPrices.sample.reshoots)
        buy(Self.one, flow)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 5 && !flow.canBuyReshoot)
    }

    // MARK: The sheet without them

    struct Choosing: Sendable {
        var before: [Int]
        /// With three more photos: 9, 10 and 11.
        var after: [Int]
        /// When nobody pays.
        var printed: [Int]
    }

    private static let choosing = [
        // The new ones took the places of 2 and 4, so those come back.
        Choosing(before: [1, 2, 3, 4], after: [1, 9, 3, 10], printed: [1, 2, 3, 4]),
        // They moved some. Everything old stays where it is now.
        Choosing(before: [1, 2, 3, 4], after: [9, 4, 10, 1], printed: [2, 4, 3, 1]),
        Choosing(before: [5, 6], after: [11, 10, 9, 5], printed: [6, 1, 2, 5]),
        Choosing(before: [], after: [9, 10, 11, 5], printed: [1, 2, 3, 5]),
        // No new photo on the sheet.
        Choosing(before: [1, 2, 3, 4], after: [8, 7, 6, 5], printed: [8, 7, 6, 5]),
    ]

    @Test(arguments: choosing)
    func theSheetWithoutThemIsNeverShortOfAPhoto(sheet: Choosing) {
        let flow = atSelect()
        for number in sheet.before { flow.togglePhoto(number) }
        buy(Self.three, flow)
        shoot(3, flow)
        for number in sheet.before { flow.togglePhoto(number) }
        for number in sheet.after { flow.togglePhoto(number) }
        flow.goForward()
        #expect(flow.choices.select.numbers == sheet.after && flow.owedReshoot == Self.three)
        #expect(flow.numbersWithoutReshoot == sheet.printed)
    }

    @Test func aPhotoComesTwiceBeforeAPlaceStaysEmpty() {
        var picks = PhotoPicks()
        for number in [3, 4, 5, 1] { picks.toggle(number, limit: 4) }
        #expect(picks.numbersUsingOnly([1, 2], before: [2]) == [2, 1, 2, 1])
        #expect(picks.numbersUsingOnly([], before: []) == [])
    }

    // MARK: The bill

    /// At the extras, with one new photo on the sheet.
    private func atExtras() -> FlowModel {
        let flow = atSelect()
        buy(Self.one, flow)
        shoot(1, flow)
        for number in [9, 1, 2, 3] { flow.togglePhoto(number) }
        flow.goForward()
        flow.choices.addons.offer = .open(.sample)
        #expect(flow.step == .addons && flow.owedReshoot == Self.one)
        return flow
    }

    private func bill(_ id: String, _ vnd: Int) -> Payment.Bill {
        Payment.Bill(orderID: id, totalVnd: vnd)
    }

    @Test func morePhotosAloneNeedNoOrderHere() {
        let flow = atExtras()
        #expect(flow.billVnd == 15_000 && flow.unpaidVnd == 15_000)
        #expect(flow.nextPress == .goOn)
        flow.goForward()
        flow.goForward()
        #expect(flow.isLast && flow.unpaidVnd == 15_000)
        flow.choices.reshoot.settle(isPaid: true)
        #expect(flow.unpaidVnd == nil && flow.choices.reshoot.paid == Self.one)
        flow.choices.reshoot.settle(isPaid: false)
        #expect(flow.choices.reshoot.paid == Self.one, "the first answer counts")
    }

    @Test func extrasGoOnTheSameBill() {
        let flow = atExtras()
        flow.choices.addons.changeExtraPrints(by: 2)
        #expect(flow.billVnd == 45_000 && flow.nextPress == .order)
        flow.goForward()
        flow.choices.addons.payment.wait(for: bill("add_1", 45_000))
        #expect(flow.unpaidVnd == 45_000)

        // Rather no extras. The counter still has them on the bill, so it needs a new one.
        flow.choices.addons.payment.changeMind()
        flow.choices.addons.chooseNothing()
        #expect(flow.billVnd == 15_000 && flow.nextPress == .order)
        flow.goForward()
        #expect(flow.choices.addons.payment.order == .asking)
        // Nobody is kept in the booth by a server that is down.
        flow.choices.addons.payment.fail()
        #expect(flow.nextPress == .goOn && flow.unpaidVnd == 15_000)
    }

    @Test func aCancelledBillLeavesNothingToPay() {
        let flow = atExtras()
        flow.choices.addons.changeExtraPrints(by: 1)
        flow.goForward()
        flow.choices.addons.payment.wait(for: bill("add_1", 30_000))
        flow.choices.reshoot.settle(isPaid: false)
        flow.choices.addons.payment.markEnded("add_1")
        #expect(flow.owedReshoot == nil && flow.unpaidVnd == nil && flow.billVnd == 15_000)
        flow.choices.addons.chooseNothing()
        #expect(flow.nextPress == .goOn && flow.billVnd == 0)
    }
}
