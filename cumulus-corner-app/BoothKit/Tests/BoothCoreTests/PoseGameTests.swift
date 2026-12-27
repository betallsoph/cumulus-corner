import Testing
@testable import BoothCore

struct PoseGameTests {
    /// At the shooting step, with the countdown running.
    private func booth(_ poses: [Pose], features: Set<Feature> = Feature.standard) -> FlowModel {
        let flow = FlowModel(features: features)
        for pose in poses { flow.choices.character.togglePose(pose.id) }
        flow.jump(to: .shoot)
        flow.startShot()
        return flow
    }

    private func wait(_ seconds: Int, _ flow: FlowModel) {
        for _ in 0..<seconds { flow.choices.shoot.tick() }
    }

    @Test func aCopiedPoseMakesTheCountdownShort() {
        let pose = Pose.all[2]
        let flow = booth([pose])
        #expect(flow.wantsPose && flow.pose == pose && flow.poseScore == nil)
        wait(3, flow)
        flow.saw([pose.body])
        #expect(flow.isPoseCopied && flow.choices.shoot.phase == .counting(7), "one look is not enough")
        flow.saw([pose.body])
        #expect(flow.choices.shoot.phase == .counting(Shooting.hurrySeconds))
        flow.saw([pose.body])
        #expect(flow.choices.shoot.phase == .counting(Shooting.hurrySeconds))
    }

    /// Whoever stands like that already still gets a moment to move.
    @Test func nobodyIsRushedRightAfterAPhoto() {
        let pose = Pose.all[2]
        let flow = booth([pose])
        for _ in 0..<5 { flow.saw([pose.body]) }
        #expect(flow.choices.shoot.phase == .counting(10) && flow.isPoseCopied)
        wait(3, flow)
        flow.saw([pose.body])
        #expect(flow.choices.shoot.phase == .counting(7), "looks from before do not count")
    }

    @Test func anotherPoseChangesNothing() {
        let flow = booth([Pose.all[2]])
        wait(5, flow)
        flow.saw([Pose.all[2].body])
        flow.saw([Pose.all[3].body])
        flow.saw([Pose.all[2].body])
        #expect(flow.choices.shoot.phase == .counting(5), "the good looks were not in a row")
        flow.saw([])
        #expect(flow.poseScore == 0)
    }

    @Test func theBoothShootsWithoutThePoseToo() {
        let flow = booth([Pose.all[2]])
        wait(10, flow)
        #expect(flow.choices.shoot.phase == .taking)
        flow.saw([Pose.all[2].body])
        #expect(flow.poseScore == nil && flow.choices.shoot.phase == .taking)
    }

    @Test func everyPhotoGetsTheNextPose() {
        let (first, second) = (Pose.all[3], Pose.all[0])
        let flow = booth([first, second])
        #expect(flow.chosenPoses == [first, second])
        for wanted in [first, second, first] {
            #expect(flow.pose == wanted)
            wait(10, flow)
            flow.finishPhoto(taken: true)
            #expect(flow.poseScore == nil)
            flow.startShot()
        }
    }

    @Test func aPoseCanBeTakenBack() {
        var choice = CharacterChoice()
        choice.togglePose("a")
        choice.togglePose("b")
        choice.togglePose("a")
        #expect(choice.poseIDs == ["b"])
    }

    @Test func thereIsNoGameWithoutPosesOrTheFeature() {
        #expect(!booth([]).wantsPose)
        let flow = booth([Pose.all[0]], features: [.character])
        #expect(!flow.wantsPose && flow.pose == nil && flow.chosenPoses.isEmpty)
        flow.saw([Pose.all[0].body])
        #expect(flow.poseScore == nil)
    }

    @Test func nobodyLooksWhileTheCustomersChoose() {
        let flow = booth([Pose.all[0]])
        flow.jump(to: .character)
        #expect(!flow.wantsPose && flow.chosenPoses.count == 1)
    }
}
