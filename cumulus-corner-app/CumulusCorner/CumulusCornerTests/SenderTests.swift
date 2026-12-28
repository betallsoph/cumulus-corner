import BoothCamera
import BoothCore
import BoothServer
import BoothSheets
import BoothStore
import Foundation
import Testing
@testable import CumulusCorner

/// Rounds are called one by one, so no test waits for a clock.
@MainActor
struct SenderTests {
    private let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    private let shop = FakeShop()
    private let code = "AAAAAAAAAAAAAAAAAAAAAA"

    private func makeSender() -> Sender { Sender(servers: Servers(shop), root: root) }

    /// A visit with two photos and a confirmed sheet, as the booth leaves it on disk.
    private func makeVisit(
        hasDigital: Bool = true, package: String? = nil
    ) async throws -> (SessionFolder, PrintItem, FilesItem) {
        let folder = try SessionFolder.create(in: root)
        let camera = FakeCamera()
        for number in 1...2 { try folder.savePhoto(await camera.takePhoto(), number: number) }
        let layout = try #require(try SheetLayouts.all().first)
        try folder.saveSheet(SheetComposer.png(SheetComposer.compose(layout, photos: [])))
        let print = PrintItem(
            id: UUID().uuidString.lowercased(), purpose: .package, copies: 1, sessionID: "ses_1",
            sheet: folder.sheetForPrinter)
        let files = FilesItem(
            code: code, sessionID: "ses_1",
            packageID: package ?? (hasDigital ? "cap-doi" : "hoc-sinh"),
            hasDigital: hasDigital, language: "vi", shotAt: "2026-12-25T10:00:00Z")
        return (folder, print, files)
    }

    private func makeOrder(
        _ id: String?, prints: Int, hasDigital: Bool, minutesAgo: Double = 0
    ) -> OrderItem {
        OrderItem(
            id: UUID().uuidString.lowercased(), orderID: id, extraPrints: prints,
            hasDigital: hasDigital, sessionID: "ses_1", createdAt: Date.now - minutesAgo * 60)
    }

    private func clean() { try? FileManager.default.removeItem(at: root) }

    @Test func printsThenHandsOverTheFiles() async throws {
        defer { clean() }
        let sender = makeSender()
        let (folder, print, files) = try await makeVisit()
        try sender.add(print, files, in: folder)

        #expect(await sender.sendFiles())
        #expect(shop.visits.isEmpty, "the print goes first")
        #expect(await sender.sendPrints())
        #expect(shop.printed.map(\.id) == [print.id] && shop.printed[0].kind == .package)
        let sheet = try folder.read("sheet-1.png")
        #expect(shop.sheets[print.id] == sheet)
        #expect(sender.prints.isEmpty && folder.waiting(PrintItem.self).isEmpty)

        // The customers can still buy the upgrade, so the visit stays open.
        #expect(await sender.sendFiles())
        #expect(await sender.sendFiles())
        #expect(shop.fileCalls == ["sheet-1.png", "photo-1.jpg", "photo-2.jpg"])
        #expect(shop.visits[code]?.isComplete == false)

        sender.closeVisit()
        #expect(await sender.sendFiles())
        let visit = try #require(shop.visits[code])
        #expect(visit.isComplete && shop.fileCalls.count == 3)
        #expect(
            visit.info
                == VisitInfo(
                    sessionId: "ses_1", packageId: "cap-doi", digitalIncluded: true, lang: "vi",
                    shotAt: "2026-12-25T10:00:00Z"))
        #expect(visit.files["photo-2.jpg"]?.starts(with: [0xFF, 0xD8]) == true)
        #expect(sender.files.isEmpty && folder.waiting(FilesItem.self).isEmpty)
    }

    @Test func aPackageWithAGIFGetsOneOfAllPhotos() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit(package: "nhom-ban")
        let first = makeSender()
        try first.add(print, files, in: folder)
        #expect(await first.sendPrints())
        #expect(await first.sendFiles())
        #expect(shop.fileCalls == ["sheet-1.png", "photo-1.jpg", "photo-2.jpg", "gif-1.gif"])

        // It is not made or sent a second time after a restart.
        let second = makeSender()
        #expect(await second.sendFiles())
        #expect(shop.fileCalls.count == 4 && shop.visits[code]?.isComplete == true)
        let gif = try #require(shop.visits[code]?.files["gif-1.gif"])
        #expect(gif.starts(with: Data("GIF8".utf8)))
    }

    @Test func aPackageWithAVideoGetsTheFastFilm() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit(package: "vip-dem")
        let frame = try FastFilm.picture(
            try #require(PhotoReader.read(await FakeCamera().takePhoto(), longestSide: 640)),
            shape: 1.5)
        for number in 1...FastFilm.fewestPictures {
            try folder.saveFilmPicture(frame, number: number)
        }
        let sender = makeSender()
        try sender.add(print, files, in: folder)
        #expect(await sender.sendPrints())
        #expect(await sender.sendFiles())
        #expect(shop.fileCalls.suffix(2) == ["gif-1.gif", "video-1.mp4"])
        let film = try #require(shop.visits[code]?.files["video-1.mp4"])
        #expect(film.dropFirst(4).starts(with: Data("ftyp".utf8)))
        #expect(folder.filmPictures().isEmpty)

        // It is not made or sent a second time.
        sender.closeVisit()
        #expect(await sender.sendFiles())
        #expect(shop.fileCalls.count == 5 && shop.visits[code]?.isComplete == true)
    }

    /// Without enough pictures there is no film, and nothing waits for it.
    @Test func theOtherFilesDoNotWaitForAFilm() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit(package: "vip-dem")
        try folder.saveFilmPicture(Data([1]), number: 1)
        let sender = makeSender()
        try sender.add(print, files, in: folder)
        #expect(await sender.sendPrints())
        sender.closeVisit()
        #expect(await sender.sendFiles())
        #expect(shop.visits[code]?.isComplete == true)
        #expect(shop.fileCalls == ["sheet-1.png", "photo-1.jpg", "photo-2.jpg", "gif-1.gif"])
    }

    @Test func withoutTheNetworkNothingIsLost() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit()
        shop.isDown = true
        let first = makeSender()
        try first.add(print, files, in: folder)
        #expect(await first.sendPrints() == false)
        #expect(await first.sendFiles() == false)
        #expect(shop.printed.isEmpty)

        // The app is started again, and the network is back.
        shop.isDown = false
        let second = makeSender()
        #expect(second.prints.map(\.item) == [print] && second.files.map(\.item) == [files])
        #expect(await second.sendPrints())
        #expect(await second.sendFiles())
        #expect(shop.printed.map(\.id) == [print.id] && shop.visits[code]?.isComplete == true)
        #expect(makeSender().prints.isEmpty && makeSender().files.isEmpty)
    }

    @Test func aSheetIsNotPrintedWhenAnotherBoothHasTheTicket() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit()
        shop.isDown = true
        let first = makeSender()
        try first.add(print, files, in: folder)
        #expect(await first.sendPrints() == false)

        // Staff opened the ticket again before the network was back.
        shop.isDown = false
        shop.reopened = ["ses_1"]
        let second = makeSender()
        #expect(await second.sendPrints())
        #expect(shop.printCalls == 1 && shop.printed.isEmpty && second.prints.isEmpty)
        #expect(folder.waiting(PrintItem.self).isEmpty && folder.hasPackagePrint)

        // What was paid on its own still comes out.
        let extra = PrintItem(
            id: UUID().uuidString.lowercased(), purpose: .extra, copies: 1, sessionID: "ses_1",
            sheet: folder.sheetForPrinter)
        try folder.keep(extra)
        #expect(await makeSender().sendPrints())
        #expect(shop.printed.map(\.id) == [extra.id])
    }

    @Test func aLostAnswerDoesNotPrintTwice() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit()
        shop.losesPrintAnswers = true
        let first = makeSender()
        try first.add(print, files, in: folder)
        #expect(await first.sendPrints() == false)
        #expect(await first.sendPrints() == false)

        shop.losesPrintAnswers = false
        let second = makeSender()
        #expect(await second.sendPrints())
        #expect(shop.printCalls == 3 && shop.printed.count == 1)
    }

    @Test func aRefusedPrintIsSetAsideAndHoldsUpNothing() async throws {
        defer { clean() }
        let sender = makeSender()
        let (folder, print, files) = try await makeVisit()
        try sender.add(print, files, in: folder)
        sender.closeVisit()
        shop.problem = .refused("invalid_request")
        #expect(await sender.sendPrints())
        #expect(await sender.sendPrints())
        #expect(shop.printCalls == 1 && sender.refused.count == 1)
        #expect(folder.waiting(PrintItem.self) == [print], "it stays on disk")

        shop.problem = nil
        #expect(await sender.sendFiles())
        #expect(shop.visits[code]?.isComplete == true)
        sender.sendRefusedAgain()
        #expect(await sender.sendPrints())
        #expect(shop.printed.count == 1)
    }

    @Test(arguments: [ServerError.notAllowed, .noAnswer, .badAnswer])
    func whatStaffOrTimeCanFixIsTriedAgain(problem: ServerError) async throws {
        defer { clean() }
        let sender = makeSender()
        let (folder, print, files) = try await makeVisit()
        try sender.add(print, files, in: folder)
        shop.problem = problem
        #expect(await sender.sendPrints() == false)
        #expect(await sender.sendFiles() == false)
        #expect(sender.refused.isEmpty)
        shop.problem = nil
        #expect(await sender.sendPrints())
        #expect(shop.printed.count == 1)
    }

    @Test func goesOnWithTheFilesWhereItStopped() async throws {
        defer { clean() }
        let (folder, _, files) = try await makeVisit()
        try folder.keep(files)
        shop.filesUntilDown = 2
        #expect(await makeSender().sendFiles() == false)
        #expect(shop.fileCalls == ["sheet-1.png", "photo-1.jpg"])
        shop.filesUntilDown = nil
        #expect(await makeSender().sendFiles())
        #expect(shop.fileCalls == ["sheet-1.png", "photo-1.jpg", "photo-2.jpg"])
        #expect(shop.visits[code]?.isComplete == true)
    }

    @Test func aFileThatWentMissingIsSentAgain() async throws {
        defer { clean() }
        let sender = makeSender()
        let (folder, print, files) = try await makeVisit()
        try sender.add(print, files, in: folder)
        #expect(await sender.sendPrints())
        #expect(await sender.sendFiles())
        shop.lose("photo-1.jpg", of: code)
        sender.closeVisit()
        #expect(await sender.sendFiles())
        #expect(shop.fileCalls.filter { $0 == "photo-1.jpg" }.count == 2)
        #expect(shop.visits[code]?.isComplete == true)
    }

    @Test func aVisitCompletedJustBeforeACrashIsDone() async throws {
        defer { clean() }
        let (folder, _, files) = try await makeVisit()
        try folder.keep(files)
        #expect(await makeSender().sendFiles())
        try folder.keep(files)
        let again = makeSender()
        #expect(await again.sendFiles())
        #expect(again.files.isEmpty && shop.fileCalls.count == 3)
    }

    // MARK: Extras

    @Test func extraPrintsComeAfterTheMoney() async throws {
        defer { clean() }
        let sender = makeSender()
        let (folder, print, files) = try await makeVisit()
        try sender.add(print, files, in: folder)
        #expect(await sender.sendPrints())
        let order = makeOrder("add_1", prints: 3, hasDigital: false)
        shop.orders["add_1"] = .awaitingCash
        try sender.follow(order, in: folder)
        var heard: [Bool] = []
        sender.orderEnded = { _, isPaid in heard.append(isPaid) }

        #expect(await sender.followOrders())
        #expect(await sender.sendPrints())
        #expect(shop.printed.count == 1 && heard.isEmpty)

        shop.orders["add_1"] = .paid
        #expect(await sender.followOrders())
        #expect(await sender.sendPrints())
        #expect(heard == [true] && sender.orders.isEmpty)
        #expect(
            shop.printed.last
                == PrintJob(id: order.id, kind: .extra, copies: 3, sessionID: "ses_1"))
        #expect(folder.waiting(OrderItem.self).isEmpty)
    }

    // MARK: A sheet that waits for money

    /// The sheet the customers chose and the one without the second photo, which they bought.
    private func holdVisit(
        orderID: String? = nil, prints: Int = 0, minutesAgo: Double = 0
    ) async throws -> (SessionFolder, OrderItem, FilesItem) {
        let (folder, print, files) = try await makeVisit()
        try folder.saveSpareSheet(Data([1, 2, 3]))
        var order = makeOrder(orderID, prints: prints, hasDigital: false, minutesAgo: minutesAgo)
        order.held = HeldSheet(reshootID: "reshoot_1", photos: [2], printID: print.id, copies: 1)
        return (folder, order, files)
    }

    @Test(arguments: [true, false])
    func theCounterDecidesWhichSheetIsPrinted(isPaid: Bool) async throws {
        defer { clean() }
        let (folder, order, files) = try await holdVisit()
        let withIt = try folder.read(SessionFolder.sheet)
        let first = makeSender()
        try first.hold(order, files, in: folder)
        #expect(await first.followOrders())
        #expect(shop.wishes.isEmpty, "the customers are still in the booth")
        first.closeVisit()
        #expect(await first.followOrders())
        #expect(shop.orders == ["add_1": .awaitingCash])

        // The app is started again while the order waits.
        let second = makeSender()
        var heard: [Bool] = []
        second.orderEnded = { heard.append($1) }
        #expect(await second.followOrders())
        #expect(await second.sendPrints())
        #expect(await second.sendFiles())
        #expect(shop.printed.isEmpty && shop.visits.isEmpty && heard.isEmpty)

        shop.orders["add_1"] = isPaid ? .paid : .cancelled
        #expect(await second.followOrders())
        #expect(await second.sendPrints())
        #expect(await second.sendFiles())
        #expect(heard == [isPaid] && second.orders.isEmpty)
        #expect(shop.printed.map(\.id) == [order.held?.printID])
        #expect(shop.sheets.values.first == (isPaid ? withIt : Data([1, 2, 3])))
        #expect((shop.visits[code]?.files["photo-2.jpg"] != nil) == isPaid)
        #expect(shop.visits[code]?.isComplete == true)
    }

    @Test func aSheetNobodyPaysForComesOutWithoutThePhotos() async throws {
        defer { clean() }
        let (folder, order, files) = try await holdVisit(
            orderID: "add_1", prints: 1, minutesAgo: 13 * 60)
        try folder.keep(files)
        try folder.keep(order)
        shop.orders["add_1"] = .awaitingCash
        let sender = makeSender()
        #expect(await sender.followOrders())
        #expect(await sender.sendPrints())
        #expect(shop.printed.map(\.kind) == [.package], "and no extra print")
        #expect(shop.sheets.values.first == Data([1, 2, 3]))
    }

    @Test func aRefusedChangeKeepsTheOrderTheCounterHas() async throws {
        defer { clean() }
        let (folder, order, files) = try await holdVisit()
        let sender = makeSender()
        try sender.hold(order, files, in: folder)
        _ = try await sender.order(
            extraPrints: 2, hasDigital: false, sessionID: "ses_1", in: folder)
        // Somebody pays just before the customers change their mind.
        shop.orders["add_1"] = .paid
        await #expect(throws: ServerError.refused("invalid_state")) {
            try await sender.order(
                extraPrints: 1, hasDigital: false, sessionID: "ses_1", in: folder)
        }
        #expect(await sender.followOrders())
        #expect(await sender.sendPrints())
        #expect(shop.printed.map(\.copies) == [1, 2] && shop.printed.map(\.kind) == [.package, .extra])
    }

    // MARK: Extras after a restart

    /// The app stops after the extra print was sent but before the order was put away.
    @Test func aPaidOrderIsNotPrintedAgainAfterACrash() async throws {
        defer { clean() }
        let (folder, _, _) = try await makeVisit()
        let order = makeOrder("add_1", prints: 1, hasDigital: false)
        shop.orders["add_1"] = .paid
        for _ in 1...2 {
            try folder.keep(order)
            let sender = makeSender()
            #expect(await sender.followOrders())
            #expect(await sender.sendPrints())
        }
        #expect(shop.printed.count == 1 && shop.printCalls == 2)
    }

    @Test func theFilesWaitForMoneyForTheUpgrade() async throws {
        defer { clean() }
        let (folder, print, files) = try await makeVisit(hasDigital: false)
        let first = makeSender()
        try first.add(print, files, in: folder)
        #expect(await first.sendPrints())
        shop.orders["add_1"] = .awaitingCash
        try first.follow(makeOrder("add_1", prints: 0, hasDigital: true), in: folder)
        first.closeVisit()
        #expect(await first.sendFiles())
        #expect(shop.visits[code]?.isComplete == false)
        #expect(shop.visits[code]?.info.digitalIncluded == false)

        // The customers pay at the counter while the app is being started again.
        shop.orders["add_1"] = .paid
        let second = makeSender()
        #expect(await second.followOrders())
        #expect(await second.sendFiles())
        #expect(shop.visits[code]?.isComplete == true)
        #expect(shop.visits[code]?.info.digitalIncluded == true)
        #expect(shop.printed.count == 1, "nothing extra was printed")
    }

    @Test func theFilesDoNotWaitForEver() async throws {
        defer { clean() }
        let (folder, _, files) = try await makeVisit(hasDigital: false)
        try folder.keep(files)
        try folder.keep(makeOrder("add_1", prints: 0, hasDigital: true, minutesAgo: 31))
        shop.orders["add_1"] = .awaitingCash
        #expect(await makeSender().sendFiles())
        #expect(shop.visits[code]?.isComplete == true)
        #expect(shop.visits[code]?.info.digitalIncluded == false)
    }

    /// Paid at the counter long after the visit was sent, also after the app was started again.
    @Test func aLateUpgradeStillOpensThePhotos() async throws {
        defer { clean() }
        let (folder, _, files) = try await makeVisit(hasDigital: false)
        try folder.keep(files)
        try folder.keep(makeOrder("add_1", prints: 0, hasDigital: true, minutesAgo: 31))
        shop.orders["add_1"] = .awaitingCash
        #expect(await makeSender().sendFiles())
        #expect(shop.visits[code]?.isComplete == true)

        shop.orders["add_1"] = .paid
        let later = makeSender()
        #expect(await later.followOrders())
        #expect(await later.sendFiles())
        #expect(shop.visits[code]?.info.digitalIncluded == true)
        #expect(shop.fileCalls.count == 3, "no file goes twice")
        #expect(later.files.isEmpty && folder.waiting(FilesItem.self).isEmpty)
    }

    @Test func anOrderNobodyPaysIsForgotten() async throws {
        defer { clean() }
        let (folder, _, _) = try await makeVisit()
        try folder.keep(makeOrder("cancelled", prints: 1, hasDigital: false))
        try folder.keep(makeOrder("unknown", prints: 1, hasDigital: false))
        try folder.keep(makeOrder("old", prints: 1, hasDigital: false, minutesAgo: 13 * 60))
        try folder.keep(makeOrder("young", prints: 1, hasDigital: false, minutesAgo: 60))
        shop.orders = ["cancelled": .cancelled, "old": .awaitingCash, "young": .awaitingCash]
        let sender = makeSender()
        var heard: [String?: Bool] = [:]
        sender.orderEnded = { heard[$0.orderID] = $1 }
        #expect(await sender.followOrders())
        #expect(sender.orders.map(\.item.orderID) == ["young"])
        #expect(heard == ["cancelled": false, "unknown": false, "old": false])
        #expect(await sender.sendPrints())
        #expect(shop.printed.isEmpty)
    }
}
