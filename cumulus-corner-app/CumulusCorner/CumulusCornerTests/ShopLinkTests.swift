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

    func order(_ reshoot: Reshoot, _ studio: Studio) async {
        studio.flow.openReshoot()
        studio.flow.choices.reshoot.wanted = reshoot
        studio.flow.goForward()
        await studio.shop?.placeReshoot(in: studio.folder)
    }

    @Test func morePhotosComeAfterTheMoney() async throws {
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
        let offers = flow.choices.reshoot.offers
        #expect(flow.canBuyReshoot && offers == shop.catalog.reshoots)

        // One photo, then rather three: the server drops the first order.
        await order(offers[0], studio)
        let folder = try #require(studio.folder)
        #expect(folder.waiting(OrderItem.self).map(\.shots) == [1])
        flow.choices.reshoot.payment.changeMind()
        await order(offers[1], studio)
        #expect(
            shop.wishes == [
                ExtrasWish(reshoot: offers[0], sessionID: "ses_9"),
                ExtrasWish(reshoot: offers[1], sessionID: "ses_9"),
            ])
        #expect(shop.orders["add_1"] == .cancelled)
        #expect(await link.sender.followOrders())
        #expect(
            flow.choices.reshoot.payment.order
                == .waiting(Payment.Bill(orderID: "add_2", totalVnd: 21_000)))
        #expect(flow.step == .select, "nobody shoots before the money is there")

        // They go back to their photos, and only then the counter takes the money.
        flow.goBack()
        shop.orders["add_2"] = .paid
        #expect(await link.sender.followOrders())
        #expect(flow.step == .shoot && link.sender.orders.isEmpty)
        await shoot(studio, until: 9)
        #expect(flow.step == .select && !flow.canBuyReshoot)
        #expect(studio.pictures.photos.count == 9)
        #expect(
            try folder.photos().compactMap { SessionFolder.number(ofPhoto: $0) } == Array(1...9))

        for number in [9, 1, 8, 2] { flow.togglePhoto(number) }
        await studio.drawSheet()
        flow.goForward()
        studio.printSheet()
        try await wait { !link.sender.prints.isEmpty || flow.choices.select.hasFailed }
        link.sender.closeVisit()
        #expect(await link.sender.sendPrints())
        #expect(await link.sender.sendFiles())
        #expect(shop.printed.map(\.kind) == [.package], "more photos are no extra print")
        #expect(shop.visits.values.first?.files.count == 10)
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
        await order(shop.catalog.reshoots[0], studio)
        let folder = try #require(studio.folder)
        flow.jump(to: .ticket)
        studio.clear()

        try await chooseAfterAllPhotos(studio, code: "222222")
        shop.orders["add_1"] = .paid
        #expect(await link.sender.followOrders())
        #expect(flow.step == .select && flow.choices.shoot.extra == 0)
        #expect(folder.finished(OrderItem.self).map(\.shots) == [1], "staff can still find it")
        #expect(link.sender.orders.isEmpty)
    }
}
