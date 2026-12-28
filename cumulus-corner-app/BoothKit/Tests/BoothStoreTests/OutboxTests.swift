import BoothStore
import Foundation
import Testing

struct OutboxTests {
    private let print = PrintItem(
        id: "11111111-1111-4111-8111-111111111111", purpose: .package, copies: 2,
        sessionID: "ses_1", sheet: "sheet-1.png")

    private func inFolder(_ work: (URL) throws -> Void) throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        try work(root)
    }

    @Test func whatIsNotSentIsStillThereAfterARestart() throws {
        try inFolder { root in
            let visit = try SessionFolder.create(in: root)
            let order = OrderItem(
                id: "a", orderID: "add_1", extraPrints: 1, hasDigital: true, sessionID: "ses_1",
                createdAt: Date(timeIntervalSince1970: 1_800_000_000))
            let reshoot = OrderItem(
                id: "b", orderID: nil, extraPrints: 0, hasDigital: false,
                held: HeldSheet(reshootID: "reshoot_3", photos: [9, 10, 11], printID: "c", copies: 1),
                sessionID: "ses_1", createdAt: Date(timeIntervalSince1970: 1_800_000_000))
            var files = FilesItem(
                code: "AAAAAAAAAAAAAAAAAAAAAA", sessionID: "ses_1", packageID: "hoc-sinh",
                hasDigital: false, language: "vi", shotAt: "2026-12-25T10:00:00Z")
            try visit.keep(print)
            try visit.keep(order)
            try visit.keep(reshoot)
            try visit.keep(files)
            files.hasDigital = true
            try visit.keep(files)

            let found = SessionFolder.all(in: root)
            #expect(found == [visit])
            #expect(found[0].waiting(PrintItem.self) == [print])
            #expect(found[0].waiting(OrderItem.self) == [order, reshoot])
            #expect(found[0].waiting(FilesItem.self) == [files])
        }
    }

    /// Written before the app sold more photos. Its extra print is still owed.
    @Test func anOrderOfAnOlderAppIsStillRead() throws {
        try inFolder { root in
            let visit = try SessionFolder.create(in: root)
            try visit.keep(print)
            let old = #"""
                {"format":1,"item":{"id":"a","orderID":"add_1","extraPrints":2,"hasDigital":false,
                "sessionID":"ses_1","createdAt":800000000}}
                """#
            try Data(old.utf8).write(to: visit.url.appending(path: "to-send/order-a.json"))
            let found = visit.waiting(OrderItem.self)
            #expect(found.map(\.extraPrints) == [2] && found.map(\.held) == [nil])
        }
    }

    @Test func aSentItemLeavesTheOutboxButKeepsItsNote() throws {
        try inFolder { root in
            let visit = try SessionFolder.create(in: root)
            try visit.keep(print)
            try visit.finish(print)
            #expect(visit.waiting(PrintItem.self).isEmpty)
            #expect(visit.has("sent/print-\(print.id).json"))
            #expect(visit.hasPackagePrint)
            // Once more, as after a crash between sending and moving the file.
            try visit.keep(print)
            try visit.finish(print)
            #expect(visit.waiting(PrintItem.self).isEmpty)
        }
    }

    @Test func aFileOfANewerAppOrABrokenOneIsLeftAlone() throws {
        try inFolder { root in
            let visit = try SessionFolder.create(in: root)
            try visit.keep(print)
            let outbox = visit.url.appending(path: "to-send")
            try Data(#"{ "format": 2, "item": {} }"#.utf8).write(to: outbox.appending(path: "print-new.json"))
            try Data("{".utf8).write(to: outbox.appending(path: "print-broken.json"))
            #expect(visit.waiting(PrintItem.self) == [print])
            #expect(visit.has("to-send/print-new.json") && visit.has("to-send/print-broken.json"))
        }
    }

    /// Whether it waits for the money or was settled: the package is not handed over again.
    @Test func aSheetThatWaitsForMoneyCountsAsHandedOver() throws {
        try inFolder { root in
            let visit = try SessionFolder.create(in: root)
            var order = OrderItem(
                id: "a", orderID: "add_1", extraPrints: 1, hasDigital: false, sessionID: "ses_1",
                createdAt: .now)
            try visit.keep(order)
            #expect(!visit.hasPackagePrint, "only extras")
            order.held = HeldSheet(reshootID: "reshoot_1", photos: [9], printID: "c", copies: 1)
            try visit.keep(order)
            #expect(visit.hasPackagePrint)
            try visit.finish(order)
            #expect(visit.hasPackagePrint)
        }
    }

    @Test func anEmptyRootHasNoVisits() {
        #expect(SessionFolder.all(in: URL(filePath: "/nowhere-\(UUID().uuidString)")).isEmpty)
    }

    @Test func photosComeInTheOrderTheyWereTaken() throws {
        try inFolder { root in
            let visit = try SessionFolder.create(in: root)
            for number in [10, 2, 1] { try visit.savePhoto(Data([0]), number: number) }
            try visit.saveSheet(Data([1]))
            #expect(try visit.photos() == ["photo-1.heic", "photo-2.heic", "photo-10.heic"])
            #expect(visit.sheetForPrinter == "sheet-1.png")
            try visit.savePrinterSheet(Data([2]))
            #expect(try visit.read(visit.sheetForPrinter) == Data([2]))
        }
    }
}
