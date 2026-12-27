import Foundation
import Testing
@testable import BoothCore

/// The iPad and the Mac, without a network between them.
struct PanelTests {
    static let strip = SheetLayout(
        format: 1, id: "strip", version: 1, name: .init(vi: "a", en: "a"), width: 1200,
        height: 1800,
        boxes: (0..<4).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
        cuts: [600])

    static func mac() -> FlowModel {
        let flow = FlowModel(mode: .shop, layouts: [strip], countdownSeconds: 3)
        flow.scenes = [BackgroundScene(id: "da-lat", vi: "Đà Lạt", en: "Da Lat")]
        flow.characters = [BoothCharacter(id: "bear", vi: "Gấu", en: "Bear")]
        return flow
    }

    static func enter(_ flow: FlowModel) {
        flow.press(.sendCode("123456"))
        flow.open(
            with: Ticket(
                sessionID: "ses_1", package: PhotoPackage.with(id: "cap-doi")!, people: 2,
                language: .en))
    }

    /// Sent and read again, as it happens on the way.
    static func sent<Value: Codable>(_ value: Value) throws -> Value {
        try JSONDecoder().decode(Value.self, from: JSONEncoder().encode(value))
    }

    // MARK: What the iPad shows

    @Test func theIPadShowsExactlyWhatTheMacHas() throws {
        let mac = Self.mac()
        let iPad = FlowModel(try Self.sent(mac.panelState))
        #expect(iPad.panelState == mac.panelState)
        Self.enter(mac)
        mac.press(.chooseFrame("strip"))
        mac.press(.goForward)
        mac.press(.chooseScene("da-lat"))
        mac.press(.smoothSkin(true))
        mac.tick()
        iPad.follow(try Self.sent(mac.panelState))
        #expect(iPad.panelState == mac.panelState)
        #expect(iPad.step == .background && iPad.scene?.id == "da-lat" && iPad.smoothsSkin)
        #expect(iPad.secondsLeft == mac.secondsLeft && iPad.language == .en)
        #expect(iPad.canGoBack == mac.canGoBack && iPad.canContinue == mac.canContinue)
    }

    @Test func anInterruptedVisitIsAskedAboutOnTheIPadToo() throws {
        let before = Self.mac()
        Self.enter(before)
        let mac = Self.mac()
        #expect(mac.ask(about: try #require(before.savedVisit), photoCount: 2))
        let iPad = FlowModel(try Self.sent(mac.panelState))
        #expect(iPad.interrupted?.photoCount == 2)
        // Nothing else counts while the question is there.
        mac.press(.goForward)
        #expect(mac.interrupted?.answer == nil)
        mac.press(.answer(.goOn))
        #expect(mac.interrupted?.answer == .goOn)
    }

    @Test func aBrokenListOfStepsIsNoReasonToCrash() {
        var state = Self.mac().panelState
        state.booth.steps = []
        #expect(FlowModel(state).journey.steps.isEmpty == false)
        state.booth.steps = [.ticket, .ticket]
        #expect(FlowModel(state).journey.steps.isEmpty == false)
    }

    // MARK: Pressing

    @Test func aPressOnTheIPadChangesNothingUntilTheMacSaysSo() throws {
        let mac = Self.mac()
        Self.enter(mac)
        let iPad = FlowModel(mac.panelState)
        var sent: [PanelCommand] = []
        iPad.toMac = { sent.append($0) }
        iPad.press(.goForward)
        #expect(sent == [.goForward] && iPad.step == .frame)
        mac.carryOut(try Self.sent(sent[0]))
        iPad.follow(mac.panelState)
        #expect(iPad.step == .background)
    }

    @Test func theCodeStaysOnTheIPadUntilItIsWhole() {
        let mac = Self.mac()
        let iPad = FlowModel(mac.panelState)
        var sent: [PanelCommand] = []
        iPad.toMac = { sent.append($0) }
        for digit in [1, 2, 3, 4, 5, 6, 7] { iPad.press(.type(digit)) }
        iPad.press(.deleteDigit)
        iPad.press(.type(9))
        #expect(sent.isEmpty)
        // Something else changed on the Mac meanwhile.
        iPad.follow(mac.panelState)
        #expect(iPad.choices.ticket.digits == "123459" && iPad.canContinue)
        iPad.press(.goForward)
        #expect(sent == [.sendCode("123459")])
        mac.carryOut(sent[0])
        #expect(mac.choices.ticket.check == .asking)
        iPad.follow(mac.panelState)
        #expect(!iPad.canContinue)
    }

    @Test func theNextCodeCanBeTypedWhileTheLockCountsDown() {
        let mac = Self.mac()
        let iPad = FlowModel(mac.panelState)
        iPad.toMac = { _ in }
        mac.press(.sendCode("111111"))
        iPad.follow(mac.panelState)
        mac.choices.ticket.refuse(.locked(2))
        iPad.follow(mac.panelState)
        #expect(iPad.choices.ticket.digits.isEmpty && iPad.choices.ticket.isLocked)
        iPad.press(.type(4))
        for _ in 0..<2 {
            mac.choices.ticket.tick()
            iPad.follow(mac.panelState)
            #expect(iPad.choices.ticket.digits == "4")
        }
        #expect(!iPad.choices.ticket.isLocked)
    }

    @Test func aWrongCodeStaysToBeReadAndTheNextVisitStartsEmpty() {
        let mac = Self.mac()
        let iPad = FlowModel(mac.panelState)
        mac.press(.sendCode("111111"))
        mac.choices.ticket.refuse(.wrong)
        iPad.follow(mac.panelState)
        #expect(iPad.choices.ticket.digits == "111111" && iPad.choices.ticket.check == .wrong)
        Self.enter(mac)
        iPad.follow(mac.panelState)
        mac.jump(to: .ticket)
        iPad.follow(mac.panelState)
        #expect(iPad.choices.ticket.digits.isEmpty)
    }

    @Test(arguments: ["", "12345", "1234567", "12345a", "１２３４５６", "+12345"])
    func onlySixDigitsAreACode(code: String) {
        let mac = Self.mac()
        mac.press(.sendCode(code))
        #expect(mac.choices.ticket.check == .typing && mac.step == .ticket)
    }

    // MARK: What the Mac does not do

    @Test func aPressForAnotherStepDoesNothing() {
        let mac = Self.mac()
        Self.enter(mac)
        let before = mac.panelState
        for command: PanelCommand in [
            .chooseScene("da-lat"), .chooseCharacter("bear"), .togglePhoto(1), .openReshoot,
            .changeOrder, .changePrints(1), .allowTv(true), .sendCode("123456"), .type(1),
        ] {
            mac.press(command)
            #expect(mac.panelState == before, "\(command)")
        }
    }

    @Test func pressingTwiceDoesNotSkipAStep() {
        let mac = Self.mac()
        Self.enter(mac)
        var outbox = CommandOutbox()
        // Both were pressed while the iPad still showed the frames.
        let (first, second) = (outbox.add(.goForward, at: .frame), outbox.add(.goForward, at: .frame))
        mac.carryOut(first)
        mac.carryOut(second)
        #expect(mac.step == .background)
    }

    @Test func whatTheBoothDoesNotHaveCannotBeChosen() {
        let mac = Self.mac()
        Self.enter(mac)
        mac.press(.chooseFrame("other"))
        #expect(mac.choices.frame.layoutID == nil)
        mac.press(.goForward)
        mac.press(.chooseScene("other"))
        #expect(mac.choices.background.sceneID == nil)
        mac.press(.goForward)
        mac.press(.chooseCharacter("other"))
        mac.press(.togglePose("other"))
        #expect(mac.choices.character == CharacterChoice())
        mac.press(.chooseCharacter("bear"))
        mac.press(.chooseCharacter(nil))
        #expect(mac.choices.character.characterID == nil)
    }

    @Test func aPhotoThatWasNotTakenCannotBePutOnTheSheet() {
        let mac = Self.mac()
        Self.enter(mac)
        mac.choices.shoot.settle(photos: 4)
        mac.jump(to: .select)
        for number in [0, -1, 5, 4] { mac.press(.togglePhoto(number)) }
        #expect(mac.choices.select.numbers == [4])
    }

    @Test func morePhotosAreBoughtStepByStep() throws {
        let mac = Self.mac()
        Self.enter(mac)
        mac.choices.shoot.settle(photos: 8)
        mac.choices.reshoot.offers = AddonPrices.sample.reshoots
        mac.jump(to: .select)
        // Not before the offers are open.
        mac.press(.chooseReshoot("reshoot_1"))
        #expect(mac.choices.reshoot.wanted == nil)
        mac.press(.openReshoot)
        mac.press(.togglePhoto(1))
        #expect(mac.choices.select.numbers.isEmpty)
        mac.press(.chooseReshoot("reshoot_3"))
        mac.press(.goForward)
        #expect(mac.choices.reshoot.order == .asking)
        // The order is on its way: another choice comes too late.
        mac.press(.chooseReshoot("reshoot_1"))
        #expect(mac.choices.reshoot.wanted?.shots == 3)
        mac.leave(toPay: 20_000)
        #expect(mac.panelState.awayNotice?.totalVnd == 20_000 && mac.panelState.step == .ticket)
        mac.press(.sendCode("123456"))
        #expect(mac.choices.ticket.check == .typing, "the notice comes first")
        mac.press(.closeNotice)
        #expect(mac.panelState.awayNotice == nil)
    }

    @Test func extrasCannotChangeOnceTheyAreOrdered() {
        let mac = Self.mac()
        Self.enter(mac)
        mac.choices.addons.offer = .open(.sample)
        mac.jump(to: .addons)
        mac.press(.changePrints(1))
        mac.press(.changePrints(1))
        mac.press(.changePrints(-1))
        mac.press(.wantDigital(true))
        #expect(mac.choices.addons.totalVnd == 25_000)
        mac.press(.goForward)
        #expect(mac.choices.addons.payment.order == .asking)
        mac.press(.changePrints(1))
        mac.press(.wantDigital(false))
        mac.press(.buyNothing)
        #expect(mac.choices.addons.totalVnd == 25_000)
        mac.choices.addons.payment.wait(for: .init(orderID: "ord_1", totalVnd: 25_000))
        mac.press(.changeOrder)
        mac.press(.buyNothing)
        #expect(mac.choices.addons.totalVnd == 0)
    }

    // MARK: Numbers

    @Test func thePressThatCameTwiceCountsOnce() throws {
        var (outbox, inbox) = (CommandOutbox(), CommandInbox())
        inbox.begin(launch: "a")
        let first = outbox.add(.goForward, at: .frame)
        let second = outbox.add(.goBack, at: .background)
        var isNew = inbox.isNew(first)
        #expect(isNew && inbox.last == 1)
        outbox.arrived(upTo: inbox.last)
        #expect(outbox.waiting == [second])
        // The connection broke, and the iPad sends again what it knows nothing about.
        inbox.begin(launch: "a")
        isNew = inbox.isNew(first)
        #expect(!isNew)
        isNew = inbox.isNew(second)
        #expect(isNew)
        isNew = inbox.isNew(second)
        #expect(!isNew)
        #expect(try Self.sent(second) == second)
    }

    @Test func anIPadThatStartedAgainCountsFromOneAgain() {
        var inbox = CommandInbox()
        inbox.begin(launch: "a")
        var old = CommandOutbox()
        for _ in 0..<5 { _ = inbox.isNew(old.add(.goForward, at: .frame)) }
        #expect(inbox.last == 5)
        inbox.begin(launch: "b")
        var new = CommandOutbox()
        let isNew = inbox.isNew(new.add(.goForward, at: .frame))
        #expect(isNew && inbox.last == 1)
    }

    // MARK: Versions and losing the iPad

    @Test func theMacUnderstandsItsOwnVersionAndTheOneBefore() {
        #expect(PanelVersion.isUnderstood(7, by: 7) && PanelVersion.isUnderstood(6, by: 7))
        #expect(!PanelVersion.isUnderstood(5, by: 7) && !PanelVersion.isUnderstood(8, by: 7))
        #expect(!PanelVersion.isUnderstood(0, by: 1))
    }

    @Test(arguments: [PanelStanding.away, .wrongVersion, .pairing("123456")])
    func timeStandsStillWithoutTheIPad(standing: PanelStanding) {
        let mac = Self.mac()
        Self.enter(mac)
        let left = mac.secondsLeft
        mac.panel = standing
        for _ in 0..<1000 { mac.tick() }
        #expect(mac.secondsLeft == left && mac.step == .frame)
        mac.panel = .here
        mac.tick()
        #expect(mac.secondsLeft == left.map { $0 - 1 })
    }

    @Test func noNewPhotoWithoutTheIPadButTheOneThatCountsDownIsTaken() {
        let mac = Self.mac()
        Self.enter(mac)
        mac.jump(to: .shoot)
        mac.tick()
        #expect(mac.currentShot != nil)
        mac.panel = .away
        while mac.choices.shoot.phase != .taking { mac.choices.shoot.tick() }
        mac.finishPhoto(taken: true)
        for _ in 0..<100 { mac.tick() }
        #expect(mac.choices.shoot.count == 1 && mac.currentShot == nil && mac.step == .shoot)
        mac.panel = .here
        mac.tick()
        #expect(mac.currentShot != nil)
    }

    /// The two apps may differ in age, so these words must not change while `PanelVersion.current`
    /// stays the same. Whoever changes them raises it, and keeps this text for the version before.
    @Test func theWordsOfVersionOne() throws {
        #expect(PanelVersion.current == 1)
        let commands: [(PanelCommand, String)] = [
            (.goForward, #"{"goForward":{}}"#), (.goBack, #"{"goBack":{}}"#),
            (.answer(.goOn), #"{"answer":{"_0":"goOn"}}"#),
            (.answer(.finish), #"{"answer":{"_0":"finish"}}"#),
            (.closeNotice, #"{"closeNotice":{}}"#),
            (.sendCode("123456"), #"{"sendCode":{"_0":"123456"}}"#),
            (.chooseFrame("strip"), #"{"chooseFrame":{"_0":"strip"}}"#),
            (.chooseScene("a"), #"{"chooseScene":{"_0":"a"}}"#),
            (.chooseScene(nil), #"{"chooseScene":{}}"#),
            (.smoothSkin(true), #"{"smoothSkin":{"_0":true}}"#),
            (.chooseCharacter(nil), #"{"chooseCharacter":{}}"#),
            (.togglePose("a"), #"{"togglePose":{"_0":"a"}}"#),
            (.togglePhoto(3), #"{"togglePhoto":{"_0":3}}"#),
            (.openReshoot, #"{"openReshoot":{}}"#),
            (.chooseReshoot("a"), #"{"chooseReshoot":{"_0":"a"}}"#),
            (.changeOrder, #"{"changeOrder":{}}"#),
            (.changePrints(-1), #"{"changePrints":{"_0":-1}}"#),
            (.wantDigital(true), #"{"wantDigital":{"_0":true}}"#),
            (.buyNothing, #"{"buyNothing":{}}"#), (.allowTv(true), #"{"allowTv":{"_0":true}}"#),
            (.allowMosaic(false), #"{"allowMosaic":{"_0":false}}"#),
        ]
        for (command, words) in commands {
            #expect(String(decoding: try JSONEncoder().encode(command), as: UTF8.self) == words)
            #expect(try JSONDecoder().decode(PanelCommand.self, from: Data(words.utf8)) == command)
        }
    }
}
