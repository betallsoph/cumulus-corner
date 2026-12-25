import BoothCore
import Testing

struct FlowTests {
    @Test func stepsComeInOrder() {
        let flow = FlowModel()
        for digit in 1...6 { flow.type(digit) }
        var seen = [flow.step]
        while flow.step.next != nil {
            flow.goForward()
            seen.append(flow.step)
        }
        #expect(
            seen == [
                .ticket, .frame, .background, .character, .shoot, .select, .addons, .consent, .done,
            ])
    }

    @Test func reachingTheTicketScreenClearsEverything() {
        let flow = FlowModel()
        for digit in 1...6 { flow.type(digit) }
        flow.goForward()
        flow.frameTile = 0
        flow.backgroundTile = 1
        flow.shoot()
        flow.togglePhoto(3)
        flow.changeExtraPrints(by: 2)
        flow.wantsDigital = true
        flow.payWay = .qr
        flow.allowsTv = true
        flow.allowsMosaic = false
        flow.jump(to: .done)
        flow.goForward()

        #expect(flow.step == .ticket)
        #expect(flow.digits.isEmpty)
        #expect(flow.frameTile == nil)
        #expect(flow.backgroundTile == nil)
        #expect(flow.shotCount == 0)
        #expect(flow.pickedPhotos.isEmpty)
        #expect(flow.totalVnd == 0)
        #expect(flow.payWay == nil)
        #expect(flow.allowsTv == nil)
        #expect(flow.allowsMosaic == nil)
    }
}
