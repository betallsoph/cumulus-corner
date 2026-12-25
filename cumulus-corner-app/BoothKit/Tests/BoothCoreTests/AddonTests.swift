import Testing
@testable import BoothCore

struct AddonTests {
    private let bill = AddonChoice.Bill(
        orderID: "add_1", totalVnd: 40_000, payWay: .qr, transferNote: "DL1-M001")

    /// A visit with a ticket at the extras step, where the prices are known.
    private func atExtras() -> FlowModel {
        let flow = FlowModel(mode: .shop)
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        flow.open(
            with: Ticket(
                sessionID: "ses_1", package: PhotoPackage.with(id: "hoc-sinh")!, people: 1,
                language: .vi))
        #expect(flow.choices.addons.offer == .asking)
        flow.choices.addons.offer = .open(
            AddonPrices(extraPrintVnd: 15_000, maxExtraPrints: 3, digitalVnd: 10_000))
        flow.jump(to: .addons)
        return flow
    }

    @Test func buyingNothingJustGoesOn() {
        let flow = atExtras()
        #expect(flow.nextPress == .goOn && flow.canContinue)
        flow.goForward()
        #expect(flow.step == .consent)
    }

    @Test func anOrderNeedsAWayToPay() {
        let flow = atExtras()
        flow.choices.addons.changeExtraPrints(by: 9)
        flow.choices.addons.wantsDigital = true
        #expect(flow.choices.addons.extraPrints == 3)
        #expect(flow.choices.addons.totalVnd == 55_000)
        #expect(!flow.canContinue)
        flow.choices.addons.payWay = .counter
        #expect(flow.nextPress == .order && flow.canContinue)
        flow.goForward()
        #expect(flow.step == .addons && flow.choices.addons.order == .asking && !flow.canContinue)
    }

    @Test func whileWaitingForMoneyTheCustomersMayWalkOn() {
        let flow = atExtras()
        flow.choices.addons.changeExtraPrints(by: 1)
        flow.choices.addons.payWay = .qr
        flow.goForward()
        flow.choices.addons.wait(for: bill)
        #expect(flow.choices.addons.order == .waiting(bill))
        #expect(flow.nextPress == .goOn && flow.canContinue)
        flow.choices.addons.markPaid("add_1")
        #expect(flow.choices.addons.order == .paid(bill))
        #expect(flow.nextPress == .goOn && flow.canContinue)
    }

    @Test func changingTheMindGoesBackToChoosing() {
        let flow = atExtras()
        flow.choices.addons.changeExtraPrints(by: 1)
        flow.choices.addons.payWay = .qr
        flow.goForward()
        flow.choices.addons.wait(for: bill)
        flow.choices.addons.changeMind()
        #expect(flow.choices.addons.order == .choosing && flow.choices.addons.extraPrints == 1)
        flow.choices.addons.chooseNothing()
        #expect(flow.choices.addons.totalVnd == 0 && flow.nextPress == .goOn && flow.canContinue)

        // They had paid just before, and the money arrives now.
        flow.choices.addons.markPaid("add_1")
        #expect(flow.choices.addons.order == .paid(bill))
    }

    @Test func aFailedOrACancelledOrderCanBePlacedAgain() {
        let flow = atExtras()
        flow.choices.addons.changeExtraPrints(by: 1)
        flow.choices.addons.payWay = .qr
        flow.goForward()
        flow.choices.addons.fail()
        #expect(flow.choices.addons.order == .failed && flow.nextPress == .order)
        flow.goForward()
        flow.choices.addons.wait(for: bill)
        flow.choices.addons.markEnded("another")
        #expect(flow.choices.addons.order == .waiting(bill))
        flow.choices.addons.markEnded("add_1")
        #expect(flow.choices.addons.order == .ended && flow.nextPress == .order)
    }

    @Test func aClosedOfferSellsNothing() {
        let flow = atExtras()
        flow.choices.addons.offer = .closed
        flow.choices.addons.changeExtraPrints(by: 1)
        flow.choices.addons.wantsDigital = true
        #expect(flow.choices.addons.totalVnd == 0 && flow.canContinue && flow.nextPress == .goOn)
    }
}
