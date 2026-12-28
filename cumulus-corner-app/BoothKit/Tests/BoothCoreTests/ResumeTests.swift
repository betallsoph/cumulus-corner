import Foundation
import Testing
@testable import BoothCore

/// The app went down in the middle of a visit and is started again.
struct ResumeTests {
    private static let strip = SheetLayout(
        format: 1, id: "strip", version: 1, name: .init(vi: "a", en: "a"), width: 1200,
        height: 1800,
        boxes: (0..<4).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
        cuts: [600])

    private func booth(_ mode: BoothMode = .shop, _ journey: Journey = .standard) -> FlowModel {
        FlowModel(journey: journey, mode: mode, layouts: [Self.strip], countdownSeconds: 0)
    }

    private func visit(at step: FlowStep = .frame, photos: Int = 0) -> FlowModel {
        let flow = booth()
        for digit in 1...6 { flow.choices.ticket.type(digit) }
        flow.goForward()
        flow.open(
            with: Ticket(
                sessionID: "ses_1", package: PhotoPackage.with(id: "hoc-sinh")!, people: 2,
                language: .en))
        flow.jump(to: .shoot)
        shoot(photos, flow)
        flow.jump(to: step)
        for _ in 0..<7 { flow.tick() }
        return flow
    }

    private func shoot(_ count: Int, _ flow: FlowModel) {
        for _ in 0..<count {
            flow.startShot()
            flow.finishPhoto(taken: true)
        }
    }

    /// Through the same bytes as on disk, into an app that knows nothing yet.
    private func restart(
        _ old: FlowModel, photos: Int, _ answer: InterruptedVisit.Answer
    ) throws -> FlowModel {
        let file = try JSONEncoder().encode(try #require(old.savedVisit))
        let saved = try JSONDecoder().decode(SavedVisit.self, from: file)
        let flow = booth(old.mode)
        try #require(flow.ask(about: saved, photoCount: photos))
        flow.answer(answer)
        flow.reopen(photoCount: photos)
        #expect(flow.interrupted == nil)
        return flow
    }

    @Test(arguments: [
        FlowStep.frame, .background, .character, .shoot, .select, .addons, .consent,
    ])
    func everyStepGoesOnWhereItWas(step: FlowStep) throws {
        let old = visit(at: step, photos: 5)
        old.choices.background.sceneID = "tea.jpg"
        old.choices.consent.allowsTv = false
        old.togglePhoto(5)
        old.togglePhoto(2)
        let flow = try restart(old, photos: 5, .goOn)
        // A photo that was on its way is started anew.
        old.choices.shoot.cancel()
        #expect(flow.step == step && flow.choices == old.choices)
        #expect(flow.choices.clock?.left(in: step) != nil)
        #expect(flow.language == .en)
    }

    @Test func nothingIsKeptBeforeTheTicketAndAfterTheVisit() {
        let flow = booth()
        flow.choices.ticket.type(1)
        #expect(flow.savedVisit == nil)
        let old = visit(at: .done)
        #expect(old.savedVisit != nil)
        old.goForward()
        #expect(old.isFirst && old.savedVisit == nil)
    }

    @Test func thePhotosOnDiskCount() throws {
        let old = visit(at: .select, photos: 4)
        for number in [4, 1, 2, 3] { old.togglePhoto(number) }

        // The fifth was on disk already, but not in what was saved.
        let more = try restart(old, photos: 5, .goOn)
        #expect(more.step == .select && more.choices.shoot.count == 5)
        #expect(more.choices.select.numbers == [4, 1, 2, 3])

        // The fourth cannot be opened any more, so it is taken again.
        let fewer = try restart(old, photos: 3, .goOn)
        #expect(fewer.step == .shoot && fewer.choices.shoot.count == 3)
        #expect(fewer.choices.select.numbers == [1, 2, 3])
    }

    @Test func aCountdownStartsAnew() throws {
        let old = visit(at: .shoot, photos: 1)
        old.choices.shoot.start(countdown: 5)
        let flow = try restart(old, photos: 1, .goOn)
        #expect(!flow.choices.shoot.isBusy && flow.choices.shoot.canStart)
    }

    private func buyThree(_ flow: FlowModel) {
        flow.choices.reshoot.offers = AddonPrices.sample.reshoots
        flow.openReshoot()
        flow.choices.reshoot.wanted = flow.choices.reshoot.offers[1]
        flow.goForward()
    }

    @Test func photosThatWereBoughtAreStillThere() throws {
        let old = visit(at: .select, photos: 6)
        buyThree(old)
        shoot(1, old)
        let shooting = try restart(old, photos: 8, .goOn)
        #expect(shooting.step == .shoot && shooting.choices.shoot.extraLeft == 1)
        shoot(1, shooting)
        #expect(shooting.step == .select && shooting.choices.shoot.count == 9)
        #expect(shooting.owedReshoot?.shots == 3 && !shooting.canBuyReshoot)
    }

    // MARK: Not going on

    @Test func theMachineFillsTheSheetAndEndsTheVisit() throws {
        let old = visit(at: .select, photos: 5)
        old.togglePhoto(5)
        let flow = try restart(old, photos: 5, .finish)
        #expect(flow.isLast && flow.choices.select.isConfirmed)
        #expect(flow.choices.select.numbers == [5, 1, 2, 3])
        for _ in 0..<60 { flow.tick() }
        #expect(flow.isFirst && flow.savedVisit == nil, "free for the next customers")
    }

    /// Nobody is there to pay, so nobody pays, and the sheet comes out.
    @Test func whoLeavesOwesNothingForMorePhotos() throws {
        let old = visit(at: .select, photos: 5)
        old.togglePhoto(5)
        buyThree(old)
        shoot(3, old)
        old.togglePhoto(7)
        let flow = try restart(old, photos: 8, .finish)
        #expect(flow.isLast && flow.choices.select.numbers == [5, 1, 2, 3])
        #expect(flow.owedReshoot == nil && flow.unpaidVnd == nil)
    }

    @Test func aConfirmedSheetStillHasToBePaid() throws {
        let old = visit(at: .select, photos: 5)
        buyThree(old)
        shoot(3, old)
        for number in [6, 1, 2, 3] { old.togglePhoto(number) }
        old.goForward()
        let flow = try restart(old, photos: 8, .finish)
        #expect(flow.isLast && flow.owedReshoot?.shots == 3)
        #expect(flow.numbersWithoutReshoot == [4, 1, 2, 3])
    }

    @Test(arguments: [(1, [1, 1, 1, 1]), (2, [1, 2, 1, 2]), (3, [1, 2, 3, 1])])
    func withFewPhotosTheyComeAgain(count: Int, numbers: [Int]) throws {
        let flow = try restart(visit(at: .shoot, photos: count), photos: count, .finish)
        #expect(flow.isLast && flow.choices.select.numbers == numbers)
    }

    @Test func withoutAPhotoThereIsNothingToPrint() throws {
        let flow = try restart(visit(at: .background), photos: 0, .finish)
        #expect(flow.isFirst && flow.choices == Choices())
    }

    @Test func aChosenSheetStaysAsItIs() throws {
        let old = visit(at: .select, photos: 4)
        for number in [4, 3, 2, 1] { old.togglePhoto(number) }
        old.goForward()
        #expect(old.step == .addons)
        let flow = try restart(old, photos: 4, .finish)
        #expect(flow.isLast && flow.choices.select == old.choices.select)
    }

    /// Everything is chosen there, so the last screen simply comes back.
    @Test func theLastScreenDoesNotAsk() throws {
        let saved = try #require(visit(at: .done, photos: 4).savedVisit)
        let flow = booth()
        #expect(flow.ask(about: saved, photoCount: 4))
        #expect(flow.interrupted?.answer == .finish)
    }

    // MARK: The question

    @Test func onlyTheFirstAnswerCounts() throws {
        let saved = try #require(visit(photos: 2).savedVisit)
        let flow = booth()
        #expect(flow.ask(about: saved, photoCount: 2))
        #expect(flow.interrupted?.ticket?.people == 2 && flow.interrupted?.language == .en)
        flow.reopen(photoCount: 2)
        #expect(flow.interrupted != nil && flow.isFirst, "nobody answered yet")
        flow.answer(.goOn)
        flow.answer(.finish)
        #expect(flow.interrupted?.answer == .goOn)
    }

    /// Staff may have opened the ticket again for another booth in the meantime.
    @Test func theMachineEndsAVisitAloneOnlyAfterItAskedTheServer() throws {
        let saved = try #require(visit(at: .shoot, photos: 2).savedVisit)
        let flow = booth()
        #expect(flow.ask(about: saved, photoCount: 2))
        flow.finishInterrupted()
        #expect(flow.interrupted?.answer == nil)
        flow.settleInterrupted(isReopened: false)
        flow.finishInterrupted()
        #expect(flow.interrupted?.answer == .finish)

        let elsewhere = booth()
        #expect(elsewhere.ask(about: saved, photoCount: 2))
        elsewhere.settleInterrupted(isReopened: true)
        #expect(elsewhere.interrupted == nil && elsewhere.isFirst && elsewhere.savedVisit == nil)
    }

    @Test func whoeverAnswersFirstGoesOn() throws {
        let saved = try #require(visit(at: .shoot, photos: 2).savedVisit)
        let flow = booth()
        #expect(flow.ask(about: saved, photoCount: 2))
        flow.answer(.goOn)
        flow.settleInterrupted(isReopened: true)
        flow.reopen(photoCount: 2)
        #expect(flow.step == .shoot && flow.choices.shoot.count == 2)
    }

    @Test func staffCanLeaveTheQuestion() throws {
        let saved = try #require(visit().savedVisit)
        let flow = booth()
        #expect(flow.ask(about: saved, photoCount: 0))
        flow.jump(to: .ticket)
        #expect(flow.interrupted == nil && flow.choices == Choices())
    }

    @Test func aVisitThatCannotGoOnHereIsNotAskedAbout() throws {
        let real = try #require(visit(at: .background).savedVisit)
        #expect(!booth(.tryOut).ask(about: real, photoCount: 0))
        #expect(!booth(.shop, Journey([.ticket, .frame, .done])).ask(about: real, photoCount: 0))

        let tried = booth(.tryOut)
        for digit in 1...6 { tried.choices.ticket.type(digit) }
        tried.goForward()
        let saved = try #require(tried.savedVisit)
        #expect(!booth(.shop).ask(about: saved, photoCount: 0))
        let again = booth(.tryOut)
        #expect(again.ask(about: saved, photoCount: 0))
        again.finishInterrupted()
        #expect(again.interrupted?.answer == .finish, "without a ticket there is nobody to ask")

        let busy = visit(at: .frame)
        #expect(!busy.ask(about: real, photoCount: 0))
    }
}
