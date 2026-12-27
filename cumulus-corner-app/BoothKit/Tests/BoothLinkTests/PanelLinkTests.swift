import CoreGraphics
import Foundation
import Testing
@testable import BoothCore
@testable import BoothLink

/// A Mac and an iPad that find each other, pair, work together, lose each other and go on.
@MainActor
@Suite(.timeLimit(.minutes(1)))
final class PanelLinkTests {
    private static let strip = SheetLayout(
        format: 1, id: "strip", version: 1, name: .init(vi: "a", en: "a"), width: 1200,
        height: 1800,
        boxes: (0..<4).map { .init(photo: $0, x: 0, y: $0 * 100, width: 200, height: 100) },
        cuts: [600])

    /// Forty times faster than in the booth.
    private static let timing: LinkTiming = {
        var timing = LinkTiming()
        timing.beat = .milliseconds(25)
        timing.silence = .milliseconds(200)
        timing.connecting = .milliseconds(200)
        timing.rest = .milliseconds(10)
        timing.pairing = .milliseconds(400)
        return timing
    }()

    private let network = MemoryNetwork()
    private let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
    private let flow = FlowModel(mode: .shop, layouts: [strip])
    private var pictures = PanelPictures()
    private var tasks: [Task<Void, Never>] = []

    deinit {
        tasks.forEach { $0.cancel() }
        try? FileManager.default.removeItem(at: folder)
    }

    private func mac() -> PanelHost {
        PanelHost(
            flow: flow, file: PairFile(in: folder.appending(path: "mac")), door: network,
            timing: Self.timing
        ) { [weak self] in self?.pictures ?? PanelPictures() }
    }

    private func iPad(version: Int = PanelVersion.current) -> PanelRemote {
        PanelRemote(
            file: PairFile(in: folder.appending(path: "ipad")), finder: network,
            timing: Self.timing, version: version)
    }

    private func start(_ work: @escaping @MainActor () async -> Void) {
        tasks.append(Task { await work() })
    }

    private func start(_ mac: PanelHost) {
        start { await mac.listen() }
        start { await mac.watch() }
    }

    private func until(
        _ what: Comment, sourceLocation: SourceLocation = #_sourceLocation,
        _ isTrue: @MainActor () -> Bool
    ) async {
        for _ in 0..<1000 where !isTrue() { try? await Task.sleep(for: .milliseconds(5)) }
        #expect(isTrue(), what, sourceLocation: sourceLocation)
    }

    /// Both know each other already.
    private func paired(version: Int = PanelVersion.current) async throws -> (PanelHost, PanelRemote) {
        let pair = LinkPair(id: "pair", booth: BoothIdentity(number: 2), key: Data(repeating: 7, count: 32))
        for side in ["mac", "ipad"] {
            try PairFile(in: folder.appending(path: side)).save(pair)
        }
        let (mac, iPad) = (mac(), iPad(version: version))
        start(mac)
        start { await iPad.run() }
        return (mac, iPad)
    }

    private func enter() {
        flow.carryOut(.sendCode("123456"))
        flow.open(
            with: Ticket(
                sessionID: "ses_1", package: PhotoPackage.with(id: "cap-doi")!, people: 2,
                language: .vi))
    }

    private static func picture(_ gray: CGFloat) -> CGImage {
        let context = CGContext(
            data: nil, width: 40, height: 30, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        context.setFillColor(CGColor(gray: gray, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: 40, height: 30))
        return context.makeImage()!
    }

    // MARK: Working together

    @Test func aPressOnTheIPadMovesTheMacAndTheMacMovesTheIPad() async throws {
        let (mac, iPad) = try await paired()
        await until("connected") { iPad.status == .connected && mac.isConnected }
        for digit in 1...6 { iPad.flow?.press(.type(digit)) }
        iPad.flow?.press(.goForward)
        await until("the code is on the Mac") { self.flow.choices.ticket.check == .asking }
        enter()
        await until("the frames") { iPad.flow?.step == .frame }
        iPad.flow?.press(.chooseFrame("strip"))
        iPad.flow?.press(.goForward)
        await until("the next step") { iPad.flow?.step == .background }
        #expect(flow.choices.frame.layoutID == "strip")
        await until("the same on both") { iPad.flow?.panelState == self.flow.panelState }
    }

    @Test func picturesArriveAndTheNextCustomersNeverSeeThem() async throws {
        pictures[.scene("da-lat")] = Self.picture(0.2)
        let (_, iPad) = try await paired()
        await until("the scene") { iPad.pictures.images[.scene("da-lat")] != nil }
        enter()
        for number in 1...3 { pictures[.photo(number)] = Self.picture(0.5) }
        // Only what the flow reads tells the Mac to look again.
        flow.choices.shoot.settle(photos: 3)
        await until("the photos") { iPad.pictures.images[.photo(3)]?.width == 40 }
        pictures.dropPhotos()
        flow.jump(to: .ticket)
        await until("no photos") { iPad.pictures.images.count == 1 }
        #expect(iPad.pictures.images[.scene("da-lat")] != nil)
    }

    // MARK: Losing each other

    @Test func aPulledCableStopsTheClockAndPluggingInGoesOnWhereItWas() async throws {
        let (mac, iPad) = try await paired()
        await until("connected") { iPad.status == .connected && mac.isConnected }
        enter()
        flow.jump(to: .shoot)
        await until("shooting") { iPad.flow?.step == .shoot }
        network.pull()
        #expect(flow.panel == .here)
        await until("the Mac knows") { self.flow.panel == .away }
        await until("the iPad knows") { iPad.status == .searching }
        let before = flow.panelState
        for _ in 0..<500 { flow.tick() }
        #expect(flow.panelState == before)
        network.plugIn()
        await until("back") { self.flow.panel == .here && iPad.status == .connected }
        #expect(iPad.flow?.step == .shoot && flow.step == .shoot)
        flow.tick()
        #expect(flow.currentShot != nil)
    }

    @Test func anIPadThatWasRestartedIsAtTheSameStep() async throws {
        let (mac, first) = try await paired()
        await until("connected") { first.status == .connected }
        enter()
        first.flow?.press(.goForward)
        await until("a step further") { first.flow?.step == .frame || first.flow?.step == .background }
        let second = iPad()
        start { await second.run() }
        await until("the new one") { second.status == .connected && mac.isConnected }
        await until("the same step") { second.flow?.step == self.flow.step }
        #expect(second.flow?.ticket?.sessionID == "ses_1")
    }

    @Test func aBoothWithoutAnIPadNeverWaitsForOne() async throws {
        let mac = mac()
        start(mac)
        try await Task.sleep(for: .milliseconds(400))
        #expect(mac.pair == nil && flow.panel == .here)
    }

    @Test func anIPadThatNeverComesStopsTheBooth() async throws {
        try PairFile(in: folder.appending(path: "mac")).save(
            LinkPair(id: "pair", booth: BoothIdentity(number: 1), key: Data(repeating: 1, count: 32)))
        let mac = mac()
        start(mac)
        await until("away") { self.flow.panel == .away }
        // Staff can always go back to pressing on the Mac.
        mac.unpair()
        #expect(flow.panel == .here && self.mac().pair == nil)
    }

    // MARK: Versions

    @Test(arguments: [PanelVersion.current + 1, PanelVersion.current - 2])
    func twoAppsThatDoNotFitCallStaff(version: Int) async throws {
        let (_, iPad) = try await paired(version: version)
        await until("the iPad says so") { iPad.status == .wrongVersion }
        await until("the big screen too") { self.flow.panel == .wrongVersion }
        enter()
        let before = flow.panelState
        flow.tick()
        #expect(flow.panelState == before && iPad.flow == nil)
    }

    // MARK: Pairing

    @Test func theCodeOnTheBigScreenPairsTheTwo() async throws {
        let (mac, iPad) = (mac(), iPad())
        #expect(mac.pair == nil && iPad.pair == nil)
        mac.startPairing()
        let code = try #require(mac.code)
        #expect(code.count == 6 && flow.panel == .pairing(code))
        start { await mac.waitForPanel() }
        start { await iPad.lookForBooths() }
        await until("the booth is there") { iPad.booths == ["Buồng 1"] }
        await iPad.pair(with: "Buồng 1", code: code)
        #expect(iPad.problem == nil && iPad.pair != nil && iPad.pair == mac.pair)
        #expect(iPad.pair?.key.count == 32 && mac.code == nil && flow.panel == .here)
        // Both remember it after a restart.
        #expect(self.mac().pair == mac.pair && self.iPad().pair == mac.pair)
        start(mac)
        start { await iPad.run() }
        await until("connected") { iPad.status == .connected && mac.isConnected }
    }

    @Test func aWrongCodePairsNothingAndAfterFiveTriesTheCodeIsGone() async throws {
        let (mac, iPad) = (mac(), iPad())
        mac.startPairing()
        let code = try #require(mac.code)
        start { await mac.waitForPanel() }
        start { await iPad.lookForBooths() }
        await until("the booth is there") { !iPad.booths.isEmpty }
        let wrong = code == "000000" ? "111111" : "000000"
        for _ in 0..<PanelHost.mostWrongCodes {
            #expect(mac.code == code)
            await iPad.pair(with: "Buồng 1", code: wrong)
            #expect(iPad.problem == .wrongCode && iPad.pair == nil)
        }
        #expect(mac.code == nil && mac.pair == nil && flow.panel == .here)
    }

    @Test func aCodeNobodyUsesGoesAway() async throws {
        let mac = mac()
        mac.startPairing()
        start { await mac.waitForPanel() }
        await until("gone") { mac.code == nil }
        #expect(flow.panel == .here)
    }
}
