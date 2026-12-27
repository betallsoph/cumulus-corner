import Testing
@testable import BoothCore

struct ShootingTests {
    private static func layout(id: String, photos: Int) -> SheetLayout {
        SheetLayout(
            format: 1, id: id, version: 1, name: .init(vi: id, en: id), width: 1200, height: 1800,
            boxes: (0..<photos).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
            cuts: [])
    }

    @Test func countsDownThenTakesOnePhoto() {
        var shoot = Shooting()
        shoot.start(countdown: 2)
        #expect(shoot.phase == .counting(2))
        shoot.start(countdown: 2)
        shoot.tick()
        #expect(shoot.phase == .counting(1))
        shoot.tick()
        #expect(shoot.phase == .taking)
        #expect(shoot.count == 0)
        shoot.finish(photoTaken: true)
        #expect(shoot.phase == .ready)
        #expect(shoot.count == 1)
    }

    @Test func aFailedPhotoCostsNoPose() {
        var shoot = Shooting()
        shoot.start(countdown: 0)
        shoot.finish(photoTaken: false)
        #expect(shoot.count == 0 && shoot.hasFailed && shoot.canStart)
        shoot.start(countdown: 0)
        #expect(shoot.hasFailed, "they can still read about it")
        shoot.finish(photoTaken: true)
        #expect(!shoot.hasFailed && shoot.count == 1)
    }

    @Test func stopsAtTheLastPose() {
        var shoot = Shooting()
        for _ in 0..<Shooting.samplePoses + 2 {
            shoot.start(countdown: 0)
            shoot.finish(photoTaken: true)
        }
        #expect(shoot.count == Shooting.samplePoses)
        #expect(!shoot.canStart)
    }

    /// Whoever tries the app does not want to pose for a whole package. A ticket still decides.
    @Test func aTryOutCanBeShort() {
        let strip = Self.layout(id: "strip", photos: 4)
        let flow = FlowModel(layouts: [strip], countdownSeconds: 0, posesWithoutTicket: 4)
        #expect(flow.choices.shoot.allowed == 4)
        flow.jump(to: .shoot)
        flow.jump(to: .ticket)
        #expect(flow.choices.shoot.allowed == 4, "the next visit is as short")
    }

    @Test func theChosenFrameSaysHowManyPhotosAreNeeded() {
        let strip = Self.layout(id: "strip", photos: 4)
        let large = Self.layout(id: "large", photos: 1)
        let flow = FlowModel(layouts: [strip, large], countdownSeconds: 0)
        #expect(flow.layout == strip)

        flow.jump(to: .shoot)
        for taken in 0..<4 {
            #expect(!flow.canContinue, "after \(taken) photos")
            flow.startShot()
            #expect(!flow.canContinue)
            flow.choices.shoot.finish(photoTaken: true)
        }
        flow.goForward()
        #expect(flow.step == .select && !flow.canContinue)
        for number in [3, 1, 4, 2] { flow.togglePhoto(number) }
        #expect(flow.choices.select.numbers == [3, 1, 4, 2] && flow.canContinue)
        flow.togglePhoto(5)
        #expect(flow.choices.select.numbers == [3, 1, 4, 2])

        flow.chooseFrame(large)
        #expect(flow.choices.select.numbers == [3] && flow.canContinue)
    }

    private static func second(_ flow: FlowModel) {
        flow.tick()
        flow.choices.shoot.tick()
        flow.finishPhoto(taken: true)
    }

    /// Also without a clock, when somebody tries the app from the menu.
    @Test func theBoothShootsByItselfUntilThePackageIsDone() {
        let flow = FlowModel(layouts: [Self.layout(id: "strip", photos: 4)], countdownSeconds: 10)
        flow.jump(to: .shoot)
        for second in 1...79 {
            Self.second(flow)
            #expect(flow.step == .shoot && flow.choices.shoot.count == second / 10)
        }
        Self.second(flow)
        #expect(flow.step == .select && flow.choices.shoot.count == Shooting.samplePoses)

        // They come back only to look. There is nothing left to take.
        flow.goBack()
        for _ in 1...20 { Self.second(flow) }
        #expect(flow.step == .shoot && !flow.hasNextShot && flow.canContinue && flow.canGoBack)
    }

    @Test func nobodyHasToWaitForAllPhotos() {
        let flow = FlowModel(layouts: [Self.layout(id: "strip", photos: 4)], countdownSeconds: 3)
        flow.jump(to: .shoot)
        for _ in 1...11 { Self.second(flow) }
        #expect(flow.choices.shoot.isBusy && !flow.canContinue, "three of four photos")
        for _ in 1...2 { Self.second(flow) }
        #expect(flow.choices.shoot.isBusy && flow.canContinue)
        flow.goForward()
        #expect(flow.step == .select && !flow.choices.shoot.isBusy)
        for _ in 1...10 { Self.second(flow) }
        #expect(flow.choices.shoot.count == 4, "no photos while they choose")

        flow.goBack()
        for _ in 1...12 { Self.second(flow) }
        #expect(flow.step == .select && flow.choices.shoot.count == 8, "the rest of the package")
    }

    /// The app starts a photo whenever this number changes, and it does not look in between.
    @Test func everyShotHasItsOwnNumber() {
        let flow = FlowModel(countdownSeconds: 0)
        flow.jump(to: .shoot)
        #expect(flow.currentShot == nil)
        flow.startShot()
        let first = flow.currentShot
        flow.startShot()
        #expect(first != nil && flow.currentShot == first, "started again before the photo")
        flow.finishPhoto(taken: true)
        flow.startShot()
        let second = flow.currentShot
        #expect(second != nil && second != first)
        flow.jump(to: .background)
        #expect(flow.currentShot == nil)
        flow.jump(to: .shoot)
        flow.startShot()
        #expect(flow.currentShot != second)
    }

    @Test func leavingInTheMiddleOfACountdownStopsIt() {
        let flow = FlowModel()
        flow.jump(to: .shoot)
        flow.tick()
        #expect(flow.choices.shoot.phase == .counting(Shooting.countdownSeconds))
        flow.goBack()
        #expect(flow.step == .character && !flow.choices.shoot.isBusy)
    }
}
