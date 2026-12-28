import BoothCore
import BoothScreens
import BoothServer
import BoothSheets
import BoothStore
import CoreGraphics
import Foundation
import Testing
import Vision
@testable import CumulusCorner

/// A whole visit with a real ticket, from the code to the last screen, without the windows.
/// What happens after a restart is in `ShopLinkTests+Restart.swift`.
@MainActor
struct ShopLinkTests {
    let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    let shop = FakeShop()

    func clean() { try? FileManager.default.removeItem(at: root) }

    func booth(downloadPage: String? = "https://anh.example.vn") throws -> Studio {
        let config = root.appending(path: "config")
        try FileManager.default.createDirectory(at: config, withIntermediateDirectories: true)
        var json = #"{"gateway":"http://127.0.0.1:8080","deviceKey":"ccd_secret","booth":2"#
        if let downloadPage { json += #","downloadPage":"\#(downloadPage)""# }
        try Data((json + "}").utf8).write(to: config.appending(path: "booth.json"))
        let settings = try #require(try BoothSettings.read(in: config))
        let flow = FlowModel(
            booth: settings.booth, mode: .shop, layouts: try SheetLayouts.all(), countdownSeconds: 0)
        let pictures = BoothPictures()
        let visits = root.appending(path: "visits")
        let link = ShopLink(
            flow: flow, settings: settings, servers: Servers(shop), root: visits)
        let keeper = VisitKeeper(
            flow: flow, root: visits, storeFolder: root.appending(path: "running"))
        return Studio(
            flow: flow, pictures: pictures, usesFakeCamera: true, shop: link, keeper: keeper,
            root: visits)
    }

    func enter(_ code: String, _ studio: Studio) async {
        for digit in code { studio.flow.choices.ticket.type(digit.wholeNumberValue!) }
        studio.flow.goForward()
        await studio.shop?.checkTicket()
    }

    func ticket(_ package: String, session: String = "ses_9") -> Ticket {
        Ticket(
            sessionID: session, package: PhotoPackage.with(id: package)!, people: 2, language: .en)
    }

    func shoot(_ studio: Studio, until count: Int) async {
        let flow = studio.flow
        let camera = Task { await studio.runCamera() }
        while flow.choices.shoot.count < count && flow.choices.shoot.canStart {
            flow.startShot()
            await studio.shoot()
            await Task.yield()
        }
        camera.cancel()
        await camera.value
    }

    /// Takes as many photos as the frame needs and confirms them.
    func shootAndConfirm(_ studio: Studio) async throws {
        let flow = studio.flow
        flow.jump(to: .shoot)
        await shoot(studio, until: flow.photoCount)
        flow.goForward()
        for number in 1...flow.photoCount { flow.togglePhoto(number) }
        await studio.drawSheet()
        flow.goForward()
        studio.printSheet()
        let sender = try #require(studio.shop?.sender)
        try await wait { !sender.prints.isEmpty || flow.choices.select.hasFailed }
    }

    /// The sheet is drawn away from the main thread, so this gives it time, but not for ever.
    func wait(until isTrue: () -> Bool) async throws {
        for _ in 0..<500 where !isTrue() { try await Task.sleep(for: .milliseconds(20)) }
        #expect(isTrue())
    }

    private func printedSheet(_ job: PrintJob) throws -> CGImage {
        let file = try #require(shop.sheets[job.id])
        return try #require(PhotoReader.read(file, longestSide: 1800))
    }

    func codes(in picture: CGImage?) async throws -> [String] {
        var request = DetectBarcodesRequest()
        request.symbologies = [.qr]
        let picture = try #require(picture)
        return try await request.perform(on: picture).compactMap(\.payloadString)
    }

    @Test func aStudentVisitWithTheUpgrade() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let studio = try booth()
        let flow = studio.flow
        let link = try #require(studio.shop)
        await enter("123456", studio)
        #expect(flow.step == .frame && flow.ticket == ticket("hoc-sinh") && flow.language == .en)

        try await shootAndConfirm(studio)
        #expect(flow.step == .addons)
        #expect(await link.sender.sendPrints())
        let job = try #require(shop.printed.first)
        #expect(job.copies == 1 && job.kind == .package && job.sessionID == "ses_9")

        // The preview, the print and the last screen say the same, on both strips.
        let sheet = try printedSheet(job)
        #expect(sheet.width == 1200 && sheet.height == 1800)
        let onPaper = try await codes(in: sheet)
        #expect(onPaper.count == 2 && Set(onPaper).count == 1)
        let address = try #require(onPaper.first)
        #expect(address.wholeMatch(of: /https:\/\/anh\.example\.vn\/s\/[A-Za-z0-9_-]{22}/) != nil)
        #expect(try await codes(in: studio.pictures.sheet).first == address)
        #expect(try await codes(in: studio.pictures.downloadCode) == [address])

        await link.readPrices()
        #expect(flow.choices.addons.prices?.digitalVnd == 10_000)
        flow.choices.addons.wantsDigital = true
        flow.choices.addons.changeExtraPrints(by: 2)
        flow.goForward()
        await link.placeOrder(in: studio.folder)
        #expect(
            shop.wishes == [
                ExtrasWish(extraPrints: 2, hasDigital: true, sessionID: "ses_9")
            ])
        guard case .waiting(let bill) = flow.choices.addons.payment.order else {
            Issue.record("the bill is not shown: \(flow.choices.addons.payment.order)")
            return
        }
        #expect(bill.totalVnd == 40_000)

        // Rather one print only: the counter sees one order, and prints nothing before it is paid.
        flow.choices.addons.payment.changeMind()
        flow.choices.addons.changeExtraPrints(by: -1)
        flow.goForward()
        await link.placeOrder(in: studio.folder)
        #expect(shop.orders == ["add_1": .cancelled, "add_2": .awaitingCash])
        shop.orders["add_2"] = .awaitingPayment
        #expect(await link.sender.followOrders())
        #expect(await link.sender.sendPrints())
        #expect(shop.printed.count == 1)

        shop.orders["add_2"] = .paid
        #expect(await link.sender.followOrders())
        #expect(
            flow.choices.addons.payment.order
                == .paid(Payment.Bill(orderID: "add_2", totalVnd: 25_000)))
        #expect(await link.sender.sendPrints())
        #expect(shop.printed.count == 2 && shop.printed[1].copies == 1)
        #expect(shop.printed[1].kind == .extra && shop.printed[1].id != job.id)

        flow.goForward()
        flow.goForward()
        #expect(flow.isLast)
        link.sender.closeVisit()
        #expect(await link.sender.sendFiles())
        let visit = try #require(shop.visits[String(address.suffix(22))])
        #expect(visit.isComplete && visit.info.digitalIncluded && visit.info.lang == "en")
        #expect(visit.files.count == 5)

        flow.goForward()
        studio.clear()
        #expect(studio.pictures.photos.isEmpty && studio.pictures.downloadCode == nil)
    }

    @Test func aLargeSheetStandsUpForThePrinter() async throws {
        defer { clean() }
        shop.tickets["111111"] = ticket("nhom-ban")
        let studio = try booth(downloadPage: nil)
        await enter("111111", studio)
        try await shootAndConfirm(studio)
        let sender = try #require(studio.shop?.sender)
        #expect(await sender.sendPrints())
        let job = try #require(shop.printed.first)
        #expect(job.copies == 2)
        let sheet = try printedSheet(job)
        #expect(sheet.width == 1200 && sheet.height == 1800)
        // No download page yet: no code anywhere, and no upgrade for sale.
        #expect(try await codes(in: sheet).isEmpty)
        #expect(studio.pictures.downloadCode == nil)
        await studio.shop?.readPrices()
        #expect(studio.flow.choices.addons.prices?.digitalVnd == nil)
        #expect(studio.flow.choices.addons.prices?.extraPrintVnd == 15_000)
    }

    nonisolated static let refusals: [(ServerError, TicketEntry.Check)] = [
        (.tooManyAttempts(seconds: 300), .locked(300)),
        (.noAnswer, .noAnswer),
        (.badAnswer, .noAnswer),
        (.notAllowed, .needsStaff),
        (.unknownPackage, .needsStaff),
        (.refused("invalid_request"), .needsStaff),
    ]

    @Test(arguments: refusals)
    func everyProblemWithACodeHasItsMessage(problem: ServerError, check: TicketEntry.Check) async throws {
        defer { clean() }
        shop.problem = problem
        let studio = try booth()
        await enter("123456", studio)
        #expect(studio.flow.step == .ticket && studio.flow.choices.ticket.check == check)
    }

    @Test func aWrongCodeThenTheRightOne() async throws {
        defer { clean() }
        shop.tickets["222222"] = ticket("cap-doi")
        let studio = try booth()
        await enter("123456", studio)
        #expect(studio.flow.choices.ticket.check == .wrong)
        await enter("222222", studio)
        #expect(studio.flow.step == .frame && shop.triedCodes == ["123456", "222222"])
    }

    @Test func extrasThatCannotBeBoughtDoNotStopTheVisit() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let studio = try booth()
        let flow = studio.flow
        await enter("123456", studio)
        try await shootAndConfirm(studio)
        shop.isDown = true
        await studio.shop?.readPrices()
        #expect(flow.choices.addons.offer == .closed && flow.canContinue)

        shop.isDown = false
        await studio.shop?.readPrices()
        // This package has the digital photos already.
        #expect(flow.choices.addons.prices?.digitalVnd == nil)
        flow.choices.addons.changeExtraPrints(by: 1)
        flow.goForward()
        shop.isDown = true
        await studio.shop?.placeOrder(in: studio.folder)
        #expect(flow.choices.addons.payment.order == .failed && flow.canContinue)
        shop.isDown = false
        flow.goForward()
        await studio.shop?.placeOrder(in: studio.folder)
        #expect(!flow.choices.addons.payment.isChoosing)
    }

    // MARK: More photos

    /// At the choosing step, with every photo of the package taken.
    func chooseAfterAllPhotos(_ studio: Studio, code: String) async throws {
        let flow = studio.flow
        await enter(code, studio)
        flow.jump(to: .shoot)
        let poses = try #require(flow.choices.shoot.poses)
        await shoot(studio, until: poses)
        flow.goForward()
        #expect(flow.step == .select)
    }

    /// Takes them at once, as many as were bought.
    func shootMore(_ reshoot: Reshoot, _ studio: Studio) async {
        let flow = studio.flow
        flow.openReshoot()
        flow.choices.reshoot.wanted = reshoot
        let count = flow.choices.shoot.count + reshoot.shots
        flow.goForward()
        #expect(flow.step == .shoot)
        await shoot(studio, until: count)
        #expect(flow.step == .select && flow.choices.shoot.count == count)
    }

    /// Confirms these photos and waits until both sheets are on disk.
    func confirm(_ numbers: [Int], _ studio: Studio) async throws {
        for number in numbers { studio.flow.togglePhoto(number) }
        studio.flow.goForward()
        studio.printSheet()
        try await wait { studio.folder?.hasPackagePrint == true }
        #expect(studio.flow.step == .addons)
    }

    @Test func morePhotosArePrintedOnceTheyArePaid() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let studio = try booth()
        let flow = studio.flow
        let link = try #require(studio.shop)
        try await chooseAfterAllPhotos(studio, code: "123456")
        shop.isDown = true
        await link.readPrices()
        #expect(!flow.canBuyReshoot, "no prices, no button")
        shop.isDown = false
        await link.readPrices()
        #expect(flow.canBuyReshoot && flow.choices.reshoot.offers == shop.catalog.reshoots)

        await shootMore(shop.catalog.reshoots[1], studio)
        #expect(shop.wishes.isEmpty && studio.pictures.photos.count == 9)
        try await confirm([9, 1, 8, 2], studio)
        let folder = try #require(studio.folder)
        let withThem = try folder.read(SessionFolder.sheet)
        #expect(await link.sender.followOrders())
        #expect(shop.wishes.isEmpty, "the customers may still want extras on the same bill")

        // They want none, so the order goes out when they leave.
        #expect(flow.unpaidVnd == 21_000)
        link.sender.closeVisit()
        #expect(await link.sender.followOrders())
        #expect(shop.wishes == [ExtrasWish(reshootID: "reshoot_3", sessionID: "ses_9")])
        #expect(await link.sender.followOrders())
        #expect(await link.sender.sendPrints())
        #expect(await link.sender.sendFiles())
        #expect(shop.printed.isEmpty && shop.visits.isEmpty, "nothing leaves before the money")

        shop.orders["add_1"] = .paid
        #expect(await link.sender.followOrders())
        #expect(flow.unpaidVnd == nil && link.sender.orders.isEmpty)
        #expect(await link.sender.sendPrints())
        #expect(await link.sender.sendFiles())
        let job = try #require(shop.printed.first)
        #expect(shop.printed.count == 1 && job.kind == .package && job.copies == 1)
        #expect(shop.sheets[job.id] == withThem)
        #expect(shop.visits.values.first?.files.count == 10)
    }

    @Test func whoDoesNotPayGetsAFullSheetOfTheirFirstPhotos() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let studio = try booth()
        let link = try #require(studio.shop)
        try await chooseAfterAllPhotos(studio, code: "123456")
        await link.readPrices()
        await shootMore(shop.catalog.reshoots[0], studio)
        try await confirm([7, 1, 2, 3], studio)
        let folder = try #require(studio.folder)
        let withIt = try folder.read(SessionFolder.sheet)
        link.sender.closeVisit()
        #expect(await link.sender.followOrders())

        shop.orders["add_1"] = .cancelled
        #expect(await link.sender.followOrders())
        #expect(studio.flow.unpaidVnd == nil)
        #expect(await link.sender.sendPrints())
        #expect(await link.sender.sendFiles())
        let job = try #require(shop.printed.first)
        #expect(shop.printed.count == 1 && job.kind == .package)
        let sheet = try #require(shop.sheets[job.id])
        #expect(sheet != withIt && !sheet.isEmpty)
        let visit = try #require(shop.visits.values.first)
        #expect(visit.files[SessionFolder.sheet] == sheet && visit.files.count == 7)
        #expect(visit.files["photo-7.jpg"] == nil, "nobody paid for it")
        #expect(folder.has("aside/photo-7.jpg"))
    }

    @Test func extrasAndMorePhotosAreOneBill() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let studio = try booth()
        let flow = studio.flow
        let link = try #require(studio.shop)
        try await chooseAfterAllPhotos(studio, code: "123456")
        await link.readPrices()
        await shootMore(shop.catalog.reshoots[0], studio)
        try await confirm([7, 1, 2, 3], studio)

        flow.choices.addons.changeExtraPrints(by: 2)
        flow.goForward()
        await link.placeOrder(in: studio.folder)
        #expect(flow.unpaidVnd == 46_000)
        // Rather one print. The first order ends at the counter, which must not print a thing.
        flow.choices.addons.payment.changeMind()
        flow.choices.addons.changeExtraPrints(by: -1)
        flow.goForward()
        await link.placeOrder(in: studio.folder)
        #expect(shop.orders == ["add_1": .cancelled, "add_2": .awaitingCash])
        #expect(shop.wishes.map(\.reshootID) == ["reshoot_1", "reshoot_1"])
        #expect(await link.sender.followOrders())
        #expect(await link.sender.sendPrints())
        #expect(shop.printed.isEmpty && link.sender.orders.count == 1 && flow.unpaidVnd == 31_000)

        shop.orders["add_2"] = .paid
        #expect(await link.sender.followOrders())
        #expect(flow.choices.addons.payment.isPaid && flow.unpaidVnd == nil)
        #expect(await link.sender.sendPrints())
        #expect(shop.printed.map(\.kind) == [.package, .extra] && shop.printed[1].copies == 1)
        #expect(shop.sheets[shop.printed[0].id] == shop.sheets[shop.printed[1].id])
    }

    /// The counter has an order the booth knows nothing of, and takes the money for it.
    @Test func aLostAnswerToTheOrderLosesNoMoney() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let studio = try booth()
        let flow = studio.flow
        let link = try #require(studio.shop)
        try await chooseAfterAllPhotos(studio, code: "123456")
        await link.readPrices()
        await shootMore(shop.catalog.reshoots[0], studio)
        try await confirm([7, 1, 2, 3], studio)
        let withIt = try #require(studio.folder).read(SessionFolder.sheet)

        link.sender.closeVisit()
        shop.losesOrderAnswers = true
        #expect(await link.sender.followOrders() == false)
        #expect(shop.orders == ["add_1": .awaitingCash] && flow.unpaidVnd == 16_000)
        shop.losesOrderAnswers = false
        shop.orders["add_1"] = .paid
        #expect(await link.sender.followOrders())
        #expect(await link.sender.sendPrints())
        #expect(shop.printed.count == 1 && shop.sheets.values.first == withIt)
        #expect(flow.unpaidVnd == nil)
    }

    @Test func moneyForTheLastCustomersDoesNothingForTheNext() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        shop.tickets["222222"] = ticket("hoc-sinh", session: "ses_10")
        let studio = try booth()
        let flow = studio.flow
        let link = try #require(studio.shop)
        try await chooseAfterAllPhotos(studio, code: "123456")
        await link.readPrices()
        await shootMore(shop.catalog.reshoots[0], studio)
        try await confirm([7, 1, 2, 3], studio)
        flow.jump(to: .ticket)
        studio.clear()
        #expect(await link.sender.followOrders())

        try await chooseAfterAllPhotos(studio, code: "222222")
        await link.readPrices()
        await shootMore(shop.catalog.reshoots[0], studio)
        shop.orders["add_1"] = .paid
        #expect(await link.sender.followOrders())
        #expect(flow.step == .select && flow.owedReshoot?.id == "reshoot_1")
        #expect(await link.sender.sendPrints())
        #expect(shop.printed.map(\.sessionID) == ["ses_9"], "theirs comes out all the same")
    }
}
