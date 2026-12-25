import Testing
@testable import BoothCore

struct TicketTests {
    private static func layout(id: String, photos: Int, cuts: [Int]) -> SheetLayout {
        SheetLayout(
            format: 1, id: id, version: 1, name: .init(vi: id, en: id), width: 1200, height: 1800,
            boxes: (0..<photos).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
            cuts: cuts)
    }

    private static let strip = layout(id: "strip", photos: 4, cuts: [600])
    private static let large = layout(id: "large", photos: 1, cuts: [])

    private static func ticket(_ package: String, _ language: Language = .en) -> Ticket {
        Ticket(
            sessionID: "ses_1", package: PhotoPackage.with(id: package)!, people: 2,
            language: language)
    }

    /// A booth where the first code was just sent.
    private func asking() -> FlowModel {
        let flow = FlowModel(mode: .shop, layouts: [Self.strip, Self.large], countdownSeconds: 0)
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        return flow
    }

    @Test func theServerDecidesWhoGetsIn() {
        let flow = asking()
        #expect(flow.step == .ticket && flow.choices.ticket.check == .asking)
        #expect(!flow.canContinue)
        flow.choices.ticket.type(9)
        flow.choices.ticket.deleteDigit()
        #expect(flow.choices.ticket.digits == "123456")

        flow.open(with: Self.ticket("nhom-ban"))
        #expect(flow.step == .frame)
        #expect(flow.language == .en && flow.ticket?.people == 2)
        #expect(flow.choices.shoot.poses == 10)
        #expect(flow.frames == [Self.large] && flow.layout == Self.large)
    }

    @Test func aStripPackageOnlyOffersStrips() {
        let flow = asking()
        flow.open(with: Self.ticket("hoc-sinh", .vi))
        #expect(flow.frames == [Self.strip] && flow.choices.shoot.poses == 6)
        #expect(flow.language == .vi)
    }

    @Test func aPackageWithoutALimitStillStopsSomewhere() {
        let flow = asking()
        flow.open(with: Self.ticket("vip-dem"))
        #expect(flow.choices.shoot.poses == nil)
        for _ in 0..<Shooting.mostPhotos + 5 {
            flow.pressShoot()
            flow.choices.shoot.finish(photoTaken: true)
        }
        #expect(flow.choices.shoot.count == Shooting.mostPhotos)
    }

    @Test func aWrongCodeIsTypedAnew() {
        let flow = asking()
        flow.choices.ticket.refuse(.wrong)
        #expect(flow.step == .ticket && flow.choices.ticket.check == .wrong)
        flow.choices.ticket.type(7)
        #expect(flow.choices.ticket.digits == "7" && flow.choices.ticket.check == .typing)
    }

    @Test func withoutAnAnswerTheSameCodeIsSentAgain() {
        let flow = asking()
        flow.choices.ticket.refuse(.noAnswer)
        #expect(flow.canContinue)
        flow.goForward()
        #expect(flow.choices.ticket.check == .asking && flow.choices.ticket.digits == "123456")
    }

    @Test func aLockCountsDownAndTypingDoesNotOpenIt() {
        let flow = asking()
        flow.choices.ticket.refuse(.locked(2))
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        #expect(flow.choices.ticket.check == .locked(2) && !flow.canContinue)
        flow.choices.ticket.tick()
        #expect(flow.choices.ticket.check == .locked(1))
        flow.choices.ticket.tick()
        #expect(flow.choices.ticket.check == .typing && flow.canContinue)
    }

    @Test func aLateAnswerDoesNotOpenAnotherVisit() {
        let flow = asking()
        flow.choices.ticket.refuse(.wrong)
        flow.open(with: Self.ticket("cap-doi"))
        #expect(flow.step == .ticket && flow.ticket == nil)
    }

    @Test func brokenSettingsLetNobodyIn() {
        let flow = FlowModel(mode: .brokenSettings)
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        #expect(!flow.canContinue)
        flow.goForward()
        #expect(flow.step == .ticket)
    }

    @Test func someDoorsCloseBehindARealTicket() {
        let flow = asking()
        flow.open(with: Self.ticket("nhom-ban"))
        #expect(!flow.canGoBack, "the code is used up")
        flow.jump(to: .shoot)
        #expect(flow.canGoBack)
        flow.pressShoot()
        flow.choices.shoot.finish(photoTaken: true)
        flow.goForward()
        flow.togglePhoto(1)
        #expect(flow.nextPress == .printSheet)
        flow.goForward()
        #expect(flow.step == .addons && flow.choices.select.isConfirmed)
        #expect(!flow.canGoBack, "the sheet is being printed")
        flow.togglePhoto(1)
        flow.chooseFrame(Self.strip)
        #expect(flow.choices.select.numbers == [1] && flow.layout == Self.large)

        flow.goForward()
        #expect(flow.step == .consent && flow.canGoBack)
        flow.goForward()
        #expect(flow.isLast && !flow.canGoBack, "the visit is over")
        flow.goForward()
        #expect(flow.isFirst && flow.ticket == nil && flow.language == .vi)
    }

    @Test func aSheetThatCannotBeSavedGoesBackToChoosing() {
        let flow = asking()
        flow.open(with: Self.ticket("nhom-ban"))
        flow.jump(to: .select)
        flow.togglePhoto(1)
        flow.goForward()
        flow.sheetFailed()
        #expect(flow.step == .select && flow.choices.select.hasFailed)
        #expect(flow.nextPress == .printSheet && flow.canContinue)
        flow.goForward()
        #expect(flow.step == .addons && !flow.choices.select.hasFailed)
    }

    @Test func withoutAServerNothingIsFinal() {
        let flow = FlowModel(layouts: [Self.strip, Self.large])
        flow.jump(to: .select)
        #expect(flow.nextPress == .goOn && flow.frames.count == 2)
        flow.jump(to: .addons)
        flow.choices.addons.changeExtraPrints(by: 1)
        #expect(flow.canGoBack && flow.canContinue)
        flow.goForward()
        #expect(flow.step == .consent)
    }
}
