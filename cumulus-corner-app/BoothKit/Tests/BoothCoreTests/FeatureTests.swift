import Testing
@testable import BoothCore

/// What a booth can leave out.
struct FeatureTests {
    /// They are written in `booth.json` on Macs in the shops.
    @Test func theWordsNeverChange() {
        #expect(
            Feature.allCases.map(\.rawValue) == ["character", "pose-game", "smooth-skin", "video"])
    }

    @Test func aStepWithNothingToChooseIsLeftOut() {
        #expect(Journey.of(Feature.standard) == .standard)
        #expect(Journey.of([.character]) == .standard)
        #expect(Journey.of([.poseGame]) == .standard)
        let short = Journey.of([.video, .smoothSkin])
        #expect(!short.steps.contains(.character))
        #expect(short.steps.count == Journey.standard.steps.count - 1)
        #expect(FlowModel(features: []).journey == short)
    }

    /// The customers paid for all of the time, so none of it is lost.
    @Test func theTimeOfAStepThatIsLeftOutGoesToChoosing() throws {
        for package in PhotoPackage.all {
            let whole = StepClock(package)
            let short = StepClock(package, journey: .of([]))
            #expect(short.left(in: .character) == nil)
            let extra = try #require(whole.left(in: .character))
            #expect(short.left(in: .select) == whole.left(in: .select).map { $0 + extra })
        }
    }

    @Test func theFilmComesWithThePackage() throws {
        for package in PhotoPackage.all {
            let flow = FlowModel(mode: .shop)
            for digit in 1...6 { flow.choices.ticket.type(digit) }
            flow.goForward()
            flow.open(
                with: Ticket(sessionID: "ses_1", package: package, people: 2, language: .vi))
            #expect(flow.has(.video) == package.hasVideo)
        }
        #expect(FlowModel().has(.video), "to try it out")
        #expect(!FlowModel(features: [.character]).has(.video))
    }

    @Test func skinIsLeftAloneUntilSomebodyAsks() {
        let flow = FlowModel()
        #expect(!flow.smoothsSkin)
        flow.choices.background.smoothsSkin = true
        #expect(flow.smoothsSkin)
        let other = FlowModel(features: [])
        other.choices.background.smoothsSkin = true
        #expect(!other.smoothsSkin)
    }
}
