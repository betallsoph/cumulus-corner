import BoothCore
import BoothServer
import Foundation
@testable import CumulusCorner

/// The shop server as the contracts describe it, in memory: a job id prints once, a finished
/// visit takes no more files, a visit pays for more photos once. `isDown` makes every call fail.
@MainActor
final class FakeShop: TicketServer, ExtrasServer, PrintServer, MediaServer {
    var isDown = false
    var problem: ServerError?

    var tickets: [String: Ticket] = [:]
    private(set) var triedCodes: [String] = []
    /// Sessions whose ticket staff opened again.
    var reopened: Set<String> = []

    var catalog = AddonPrices(
        extraPrintVnd: 15_000, maxExtraPrints: 10, digitalVnd: 10_000,
        reshoots: [
            Reshoot(id: "reshoot_1", priceVnd: 16_000, shots: 1),
            Reshoot(id: "reshoot_3", priceVnd: 21_000, shots: 3),
        ])
    private(set) var wishes: [ExtrasWish] = []
    var orders: [String: ExtrasOrder.Status] = [:]
    /// The order is at the counter, but the booth never hears its name.
    var losesOrderAnswers = false

    /// What comes out of the printer.
    private(set) var printed: [PrintJob] = []
    private(set) var sheets: [String: Data] = [:]
    private(set) var printCalls = 0
    /// The sheet arrives, but the booth never hears about it.
    var losesPrintAnswers = false

    struct Visit {
        var info: VisitInfo
        var files: [String: Data] = [:]
        var isComplete = false
    }
    private(set) var visits: [String: Visit] = [:]
    private(set) var fileCalls: [String] = []
    /// Fails after this many files.
    var filesUntilDown: Int?

    private func answer() throws {
        if isDown { throw ServerError.noAnswer }
        if let problem { throw problem }
    }

    func redeem(_ code: String) async throws -> Ticket {
        triedCodes.append(code)
        try answer()
        guard let ticket = tickets[code] else { throw ServerError.ticketNotUsable }
        return ticket
    }

    func isReopened(_ sessionID: String) async throws -> Bool {
        try answer()
        return reopened.contains(sessionID)
    }

    func prices() async throws -> AddonPrices {
        try answer()
        return catalog
    }

    func order(_ wish: ExtrasWish) async throws -> ExtrasOrder {
        try answer()
        let earlier = wishes.enumerated().filter { $0.element.sessionID == wish.sessionID }
            .map { (id: "add_\($0.offset + 1)", wish: $0.element) }
        if wish.reshootID != nil
            && earlier.contains(where: { $0.wish.reshootID != nil && orders[$0.id] == .paid })
        {
            throw ServerError.refused("invalid_state")
        }
        for old in earlier where orders[old.id] != .paid { orders[old.id] = .cancelled }
        wishes.append(wish)
        let id = "add_\(wishes.count)"
        orders[id] = .awaitingCash
        let reshoot = catalog.reshoots.first { $0.id == wish.reshootID }?.priceVnd ?? 0
        let total = reshoot + wish.extraPrints * 15_000 + (wish.hasDigital ? 10_000 : 0)
        if losesOrderAnswers { throw ServerError.noAnswer }
        return ExtrasOrder(id: id, totalVnd: total, status: .awaitingCash)
    }

    func order(id: String) async throws -> ExtrasOrder {
        try answer()
        guard let status = orders[id] else { throw ServerError.refused("order_not_found") }
        return ExtrasOrder(id: id, totalVnd: 0, status: status)
    }

    func send(_ job: PrintJob, sheet: Data) async throws {
        printCalls += 1
        try answer()
        if let known = printed.first(where: { $0.id == job.id }) {
            guard known == job && sheets[job.id] == sheet else {
                throw ServerError.refused("job_conflict")
            }
        } else {
            printed.append(job)
            sheets[job.id] = sheet
        }
        if losesPrintAnswers { throw ServerError.noAnswer }
    }

    func open(_ code: String, _ info: VisitInfo) async throws -> VisitState {
        try answer()
        if visits[code] == nil { visits[code] = Visit(info: info) }
        let visit = visits[code]!
        if !visit.isComplete {
            visits[code]!.info = info
        } else if info.digitalIncluded {
            visits[code]!.info.digitalIncluded = true
        }
        return VisitState(
            state: visit.isComplete ? "waiting_to_upload" : "receiving",
            files: visit.files.map { VisitFile(name: $0.key, bytes: $0.value.count) })
    }

    func send(_ file: Data, name: String, to code: String) async throws {
        try answer()
        if let left = filesUntilDown {
            guard left > 0 else { throw ServerError.noAnswer }
            filesUntilDown = left - 1
        }
        guard visits[code]?.isComplete == false else { throw ServerError.refused("visit_complete") }
        fileCalls.append(name)
        visits[code]!.files[name] = file
    }

    func complete(_ code: String, files: [VisitFile]) async throws {
        try answer()
        let there = visits[code]?.files.mapValues(\.count) ?? [:]
        guard files.allSatisfy({ there[$0.name] == $0.bytes }) else {
            throw ServerError.refused("files_missing")
        }
        visits[code]!.isComplete = true
    }

    /// As if somebody cleaned the server's disk.
    func lose(_ name: String, of code: String) {
        visits[code]?.files[name] = nil
    }
}

extension Servers {
    init(_ shop: FakeShop) {
        self.init(tickets: shop, extras: shop, printer: shop, media: shop)
    }
}
