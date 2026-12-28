import BoothCore
import BoothScreens
import BoothServer
import BoothStore
import Foundation
import Testing
@testable import CumulusCorner

/// The Mac goes down in the middle of a visit. A second studio over the same files is the app
/// after the restart.
extension ShopLinkTests {
    private func start() async throws -> Studio {
        let studio = try booth()
        await studio.keeper?.findInterruptedVisit()
        return studio
    }

    private func keep(_ studio: Studio) async {
        await studio.keeper?.keep { studio.folder }
    }

    private func answer(_ answer: InterruptedVisit.Answer, _ studio: Studio) async {
        studio.flow.answer(answer)
        await studio.reopenVisit()
    }

    @Test func aVisitGoesOnWithItsPhotos() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let old = try await start()
        #expect(old.flow.interrupted == nil)
        await enter("123456", old)
        old.flow.jump(to: .shoot)
        await shoot(old, until: 3)
        old.flow.tick()
        await keep(old)

        let studio = try await start()
        let flow = studio.flow
        #expect(flow.interrupted?.photoCount == 3)
        #expect(flow.interrupted?.ticket == ticket("cap-doi"))
        #expect(studio.pictures.photos.isEmpty, "nobody sees them before the answer")
        await answer(.goOn, studio)
        old.flow.choices.shoot.cancel()
        #expect(flow.step == .shoot && flow.choices == old.flow.choices)
        #expect(flow.choices.clock?.left(in: .shoot) == 299)
        #expect(studio.folder == old.folder && studio.pictures.photos.count == 3)

        try await shootAndConfirm(studio)
        #expect(try studio.folder?.photos().count == 4)
        #expect(try #require(studio.shop).sender.prints.count == 1)
    }

    @Test func theSheetIsPrintedOnceHoweverOftenTheMacGoesDown() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let first = try await start()
        await enter("123456", first)
        first.flow.jump(to: .shoot)
        await shoot(first, until: 4)
        first.flow.goForward()
        for number in 1...4 { first.flow.togglePhoto(number) }
        first.flow.goForward()
        // Down before the sheet was drawn.
        await keep(first)

        let second = try await start()
        await answer(.goOn, second)
        #expect(second.flow.step == .addons && second.flow.choices.select.isConfirmed)
        second.printSheet()
        try await wait { second.pictures.downloadCode != nil }
        #expect(await second.shop?.sender.sendPrints() == true)
        #expect(shop.printed.count == 1)
        let address = try await codes(in: second.pictures.downloadCode)
        await keep(second)

        let third = try await start()
        await answer(.finish, third)
        #expect(third.flow.isLast)
        third.printSheet()
        #expect(try await codes(in: third.pictures.downloadCode) == address)
        #expect(third.folder?.waiting(PrintItem.self).isEmpty == true)
        #expect(await third.shop?.sender.sendPrints() == true)
        #expect(shop.printed.count == 1)
    }

    /// The order goes out while the question is on the screen, and somebody pays right away.
    @Test func moneyThatCameDuringTheQuestionStillCounts() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let old = try await start()
        try await chooseAfterAllPhotos(old, code: "123456")
        await old.shop?.readPrices()
        await shootMore(shop.catalog.reshoots[0], old)
        try await confirm([7, 1, 2, 3], old)
        await keep(old)

        let studio = try await start()
        let flow = studio.flow
        let sender = try #require(studio.shop?.sender)
        #expect(await sender.followOrders())
        #expect(shop.wishes.map(\.reshootID) == ["reshoot_1"])
        shop.orders["add_1"] = .paid
        #expect(await sender.followOrders())
        #expect(flow.interrupted != nil && sender.orders.isEmpty)
        #expect(await sender.sendPrints())

        await answer(.goOn, studio)
        #expect(flow.step == .addons && flow.unpaidVnd == 16_000)
        studio.printSheet()
        #expect(await sender.followOrders())
        #expect(await sender.sendPrints())
        #expect(flow.unpaidVnd == nil && sender.orders.isEmpty)
        #expect(shop.printed.map(\.kind) == [.package], "and only once")
    }

    /// Down after the choice was confirmed and before the sheets were drawn. Nobody comes back.
    @Test func theCounterDecidesAlsoAfterARestart() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("hoc-sinh")
        let old = try await start()
        try await chooseAfterAllPhotos(old, code: "123456")
        await old.shop?.readPrices()
        await shootMore(shop.catalog.reshoots[0], old)
        for number in [7, 1, 2, 3] { old.flow.togglePhoto(number) }
        old.flow.goForward()
        await keep(old)

        let studio = try await start()
        let sender = try #require(studio.shop?.sender)
        await answer(.finish, studio)
        studio.printSheet()
        try await wait { studio.folder?.hasPackagePrint == true }
        #expect(await sender.followOrders())
        #expect(shop.orders == ["add_1": .awaitingCash], "nobody is there to buy extras")
        shop.orders["add_1"] = .cancelled
        #expect(await sender.followOrders())
        #expect(await sender.sendPrints())
        #expect(shop.printed.map(\.kind) == [.package])
    }

    @Test func afterHalfAnHourTheMachineFinishesTheVisit() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let old = try await start()
        await enter("123456", old)
        old.flow.jump(to: .shoot)
        await shoot(old, until: 2)
        await keep(old)

        let studio = try await start()
        let flow = studio.flow
        shop.isDown = true
        await studio.shop?.askAboutInterruptedVisit()
        studio.keeper?.finishWhenTooLate(at: .now + 31 * 60)
        #expect(flow.interrupted?.answer == nil, "another booth may have the ticket by now")
        shop.isDown = false
        await studio.shop?.askAboutInterruptedVisit()
        studio.keeper?.finishWhenTooLate(at: .now + 29 * 60)
        #expect(flow.interrupted != nil && flow.interrupted?.answer == nil)
        studio.keeper?.finishWhenTooLate(at: .now + 31 * 60)
        #expect(flow.interrupted?.answer == .finish)
        await studio.reopenVisit()
        #expect(flow.isLast && flow.choices.select.numbers == [1, 2, 1, 2])
        studio.printSheet()
        try await wait { studio.shop?.sender.prints.count == 1 }
        #expect(await studio.shop?.sender.sendPrints() == true)
        #expect(shop.printed.map(\.kind) == [.package])

        flow.goForward()
        studio.clear()
        await keep(studio)
        #expect(try await start().flow.interrupted == nil)
    }

    /// The booth was down, so staff sent the customers to another one.
    @Test func aVisitThatWentOnElsewhereIsOverHere() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let old = try await start()
        await enter("123456", old)
        old.flow.jump(to: .shoot)
        await shoot(old, until: 2)
        await keep(old)

        let studio = try await start()
        #expect(studio.flow.interrupted != nil)
        shop.reopened = ["ses_9"]
        await studio.shop?.askAboutInterruptedVisit()
        #expect(studio.flow.interrupted == nil && studio.flow.isFirst && studio.flow.ticket == nil)
        #expect(studio.pictures.photos.isEmpty && studio.folder == nil)
        await keep(studio)
        #expect(try await start().flow.interrupted == nil, "and it does not come back")
        #expect(shop.printed.isEmpty)
    }

    @Test func aVisitWithoutPhotosEndsWithoutAPrint() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let old = try await start()
        await enter("123456", old)
        await keep(old)

        let studio = try await start()
        #expect(studio.flow.interrupted?.photoCount == 0)
        await answer(.finish, studio)
        #expect(studio.flow.isFirst && studio.flow.ticket == nil && studio.folder == nil)
        await keep(studio)
        #expect(try await start().flow.interrupted == nil)
    }

    @Test func aPhotoThatDoesNotOpenIsTakenAgain() async throws {
        defer { clean() }
        shop.tickets["123456"] = ticket("cap-doi")
        let old = try await start()
        await enter("123456", old)
        old.flow.jump(to: .shoot)
        await shoot(old, until: 3)
        await keep(old)
        let folder = try #require(old.folder)
        try folder.savePhoto(Data([0xFF, 0xD8]), number: 3)

        let studio = try await start()
        await answer(.goOn, studio)
        #expect(studio.flow.choices.shoot.count == 2 && studio.pictures.photos.count == 2)
        #expect(folder.has("aside/photo-3.jpg"))
        await shoot(studio, until: 3)
        #expect(try folder.photos().count == 3)
    }
}
