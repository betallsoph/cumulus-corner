import BoothCore
import Testing

struct FlowTests {
    @Test func stepsComeInOrder() {
        let flow = FlowModel()
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        var seen = [flow.step]
        while !flow.isLast {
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
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        flow.choices.frame.layoutID = "strip"
        flow.choices.background.sceneID = "lake.jpg"
        flow.choices.shoot.press(countdown: 0)
        flow.choices.shoot.finish(photoTaken: true)
        flow.choices.select.toggle(3, limit: 4)
        flow.choices.addons.changeExtraPrints(by: 2)
        flow.choices.addons.wantsDigital = true
        flow.choices.addons.payment.way = .qr
        flow.choices.consent.allowsTv = true
        flow.choices.consent.allowsMosaic = false
        flow.jump(to: .done)
        flow.goForward()

        #expect(flow.step == .ticket)
        #expect(flow.choices.ticket.digits.isEmpty)
        #expect(flow.choices.frame.layoutID == nil)
        #expect(flow.choices.background.sceneID == nil)
        #expect(flow.choices.shoot.count == 0)
        #expect(flow.choices.select.numbers.isEmpty)
        #expect(flow.choices.addons.totalVnd == 0)
        #expect(flow.choices.addons.payment.way == nil)
        #expect(flow.choices.consent.allowsTv == nil)
        #expect(flow.choices.consent.allowsMosaic == nil)
    }

    @Test func theBoothsOwnBackdropStaysUntilASceneIsChosen() {
        let flow = FlowModel()
        flow.scenes = [BackgroundScene(id: "lake.jpg", vi: "Hồ", en: "Lake")]
        #expect(flow.scene == nil)
        flow.choices.background.sceneID = "lake.jpg"
        #expect(flow.scene?.en == "Lake")
        // The picture was taken out of the folder.
        flow.scenes = []
        #expect(flow.scene == nil)
    }

    @Test func aJourneyWithoutSomeStepsMovesPastThem() {
        let flow = FlowModel(journey: Journey([.ticket, .shoot, .done]))
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        #expect(flow.step == .shoot)
        flow.jump(to: .addons)
        #expect(flow.step == .shoot)
        flow.goForward()
        #expect(flow.step == .done && flow.isLast)
        flow.goBack()
        #expect(flow.step == .shoot)
        flow.jump(to: .done)
        flow.goForward()
        #expect(flow.step == .ticket)
        #expect(flow.choices == Choices())
        #expect(flow.journey.position(of: .done) == 3)
    }

    /// These words are saved and sent. Changing one breaks old data.
    @Test func stepIdsNeverChange() {
        #expect(
            FlowStep.allCases.map(\.rawValue) == [
                "ticket", "frame", "background", "character", "shoot", "select", "addons",
                "consent", "done",
            ])
        #expect(Set(Journey.standard.steps) == Set(FlowStep.allCases))
    }
}
