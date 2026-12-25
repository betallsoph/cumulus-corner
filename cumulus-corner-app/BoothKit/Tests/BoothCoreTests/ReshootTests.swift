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

    private func bill(_ id: String, _ way: Payment.Way = .qr) -> Payment.Bill {
        Payment.Bill(orderID: id, totalVnd: 20_000, way: way, transferNote: nil)
    }

    private func shoot(_ count: Int, _ flow: FlowModel) {
        for _ in 0..<count {
            flow.pressShoot()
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

    private func order(_ wanted: Reshoot, as id: String, _ flow: FlowModel) {
        flow.openReshoot()
        flow.choices.reshoot.wanted = wanted
        flow.choices.reshoot.payment.way = .qr
        #expect(flow.nextPress == .order && flow.canContinue)
        flow.goForward()
        #expect(flow.choices.reshoot.payment.order == .asking && !flow.canContinue)
        flow.choices.reshoot.payment.wait(for: bill(id))
    }

    @Test func moneyGivesExactlyThatManyShotsAndThenTheyChooseAgain() {
        let flow = atSelect()
        for number in 1...4 { flow.togglePhoto(number) }
        order(Self.three, as: "add_1", flow)
        #expect(flow.step == .select && !flow.canContinue, "nobody shoots before the money is there")

        flow.reshootPaid("add_1", shots: 3)
        #expect(flow.step == .shoot && !flow.isBuyingReshoot && flow.choices.shoot.extraLeft == 3)
        flow.pressShoot()
        flow.finishPhoto(taken: false)
        #expect(flow.choices.shoot.extraLeft == 3, "a failed photo costs nothing")
        shoot(2, flow)
        #expect(flow.step == .shoot && flow.choices.shoot.extraLeft == 1)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 11)
        #expect(flow.choices.select.numbers == [1, 2, 3, 4], "the old choice is still there")
        flow.togglePhoto(4)
        flow.togglePhoto(11)
        #expect(flow.choices.select.numbers == [1, 2, 3, 11] && flow.nextPress == .printSheet)

        #expect(!flow.canBuyReshoot, "once per visit")
        flow.openReshoot()
        #expect(!flow.isBuyingReshoot)
        flow.goBack()
        #expect(flow.step == .shoot && !flow.choices.shoot.canPress)
        #expect(flow.choices.shoot.allowed == 11)
    }

    @Test func whatThePackageStillGivesIsNotLost() {
        let flow = atSelect(photos: 6)
        order(Self.one, as: "add_1", flow)
        flow.reshootPaid("add_1", shots: 1)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 7)
        flow.goBack()
        shoot(5, flow)
        #expect(flow.step == .shoot && flow.choices.shoot.count == 9)
    }

    @Test func aPackageWithoutALimitGetsMoreToo() {
        var shoot = Shooting(poses: nil)
        for _ in 0..<Shooting.mostPhotos {
            shoot.press(countdown: 0)
            shoot.finish(photoTaken: true)
        }
        #expect(!shoot.canPress)
        shoot.add(1)
        #expect(shoot.canPress && shoot.allowed == nil)
    }

    @Test func theCustomersCanGoBackWithoutPaying() {
        let flow = atSelect()
        flow.openReshoot()
        #expect(flow.isBuyingReshoot && !flow.canContinue, "nothing is chosen yet")
        flow.choices.reshoot.wanted = Self.one
        #expect(!flow.canContinue, "nor how to pay")
        flow.goBack()
        #expect(flow.step == .select && !flow.isBuyingReshoot)
        for number in 1...4 { flow.togglePhoto(number) }

        // The same with an order that waits for money. It is still there when they look again.
        order(Self.one, as: "add_1", flow)
        flow.goBack()
        #expect(!flow.isBuyingReshoot && flow.nextPress == .printSheet && flow.canContinue)
        flow.openReshoot()
        #expect(flow.choices.reshoot.payment.order == .waiting(bill("add_1")))
        flow.goBack()
        flow.goForward()
        #expect(flow.step == .addons && flow.choices.shoot.extra == 0)
    }

    @Test func lateMoneyStillGivesTheShots() {
        let flow = atSelect()
        order(Self.one, as: "add_1", flow)
        flow.choices.reshoot.payment.changeMind()
        flow.goBack()
        flow.togglePhoto(2)
        flow.reshootPaid("add_1", shots: 1)
        #expect(flow.step == .shoot && flow.choices.shoot.extraLeft == 1)
        #expect(!flow.choices.reshoot.isForSale)
    }

    /// They went back to another frame in the meantime, so nothing pulls them away from it.
    @Test func moneyThatFindsThemAtAnEarlierStepWaitsForThem() {
        let flow = atSelect()
        order(Self.one, as: "add_1", flow)
        flow.goBack()
        flow.jump(to: .frame)
        flow.reshootPaid("add_1", shots: 1)
        #expect(flow.step == .frame)
        while flow.step != .shoot { flow.goForward() }
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 9)
    }

    @Test func leavingEarlyKeepsWhatWasPaid() {
        let flow = atSelect()
        order(Self.three, as: "add_1", flow)
        flow.reshootPaid("add_1", shots: 3)
        shoot(1, flow)
        flow.goForward()
        #expect(flow.step == .select && flow.choices.shoot.extraLeft == 2)
        flow.goBack()
        shoot(2, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 11)
    }

    @Test func aSheetAtThePrinterEndsTheOffer() {
        let flow = atSelect()
        order(Self.one, as: "add_1", flow)
        flow.goBack()
        for number in 1...4 { flow.togglePhoto(number) }
        flow.goForward()
        #expect(flow.step == .addons && !flow.canBuyReshoot)
        flow.reshootPaid("add_1", shots: 1)
        #expect(flow.step == .addons)

        // The sheet did not get out after all, so the shots can still be taken.
        flow.sheetFailed()
        #expect(flow.step == .select && flow.choices.shoot.extraLeft == 1)
        flow.goBack()
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 9)
    }

    @Test func moneyForTheLastCustomersDoesNothingForTheNext() {
        let flow = atSelect()
        order(Self.three, as: "add_1", flow)
        flow.jump(to: .ticket)
        enter(flow, "ses_2")
        #expect(flow.choices.reshoot.offers.isEmpty)
        flow.jump(to: .select)
        flow.reshootPaid("add_1", shots: 3)
        #expect(flow.step == .select && flow.choices.shoot.extra == 0)
        #expect(!flow.choices.reshoot.isBought)
    }

    @Test func aCancelledOrderCanBePlacedAgain() {
        let flow = atSelect()
        order(Self.one, as: "add_1", flow)
        flow.choices.reshoot.payment.markEnded("add_1")
        #expect(flow.isBuyingReshoot && flow.choices.reshoot.payment.order == .ended)
        flow.goForward()
        flow.choices.reshoot.payment.fail()
        #expect(flow.choices.reshoot.payment.order == .failed && flow.canContinue)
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
        flow.choices.reshoot.payment.way = .counter
        #expect(flow.nextPress == .goOn)
        flow.goForward()
        #expect(flow.step == .shoot)
        shoot(1, flow)
        #expect(flow.step == .select && flow.choices.shoot.count == 5 && !flow.canBuyReshoot)
    }
}
