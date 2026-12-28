import BoothCore
import BoothServer
import BoothSheets
import BoothStore
import Foundation
import Observation
import os

/// Sends what the visits left in their outboxes, again and again until the shop server has it,
/// also after a restart. Prints, extras and digital files go side by side, so large photos never
/// hold up a print.
@Observable
final class Sender {
    nonisolated struct Errand<Item: OutboxItem>: Equatable, Sendable {
        let folder: SessionFolder
        var item: Item

        var id: String { "\(folder.url.lastPathComponent)/\(Item.kind)-\(item.id)" }
    }

    private(set) var prints: [Errand<PrintItem>] = []
    private(set) var orders: [Errand<OrderItem>] = []
    private(set) var files: [Errand<FilesItem>] = []
    /// The server said no to these. They stay on disk, and staff can have them sent again.
    private(set) var refused: Set<String> = []

    /// Hears how an order ended, for the screens: paid or not.
    @ObservationIgnored var orderEnded: (OrderItem, Bool) -> Void = { _, _ in }

    /// The customers of this visit can still buy something.
    @ObservationIgnored private var openVisit: SessionFolder?
    /// Prints that were tried at least once.
    @ObservationIgnored private var tried: Set<String> = []
    /// Visits whose files are all at the server but that may still change.
    @ObservationIgnored private var delivered: Set<String> = []
    @ObservationIgnored private var orderRounds = 0
    @ObservationIgnored private let servers: Servers
    @ObservationIgnored private let log = Logger(
        subsystem: "com.theCumulusBrand.CumulusCorner", category: "sender")

    /// An order this young is asked about every round: the customers may be looking at the screen.
    private static let freshFor: TimeInterval = 10 * 60
    /// The digital files wait this long for money for the upgrade.
    private static let upgradeWait: TimeInterval = 30 * 60
    /// Nobody pays for an order after this.
    private static let longestOrder: TimeInterval = 12 * 60 * 60

    /// Starts with everything an earlier run did not get to send.
    init(servers: Servers, root: URL) {
        self.servers = servers
        for folder in SessionFolder.all(in: root) {
            prints += folder.waiting(PrintItem.self).map { Errand(folder: folder, item: $0) }
            orders += folder.waiting(OrderItem.self).map { Errand(folder: folder, item: $0) }
            files += folder.waiting(FilesItem.self).map { Errand(folder: folder, item: $0) }
        }
    }

    /// Keeps a confirmed visit on disk before the first try. The print comes last: from then on
    /// it will be printed, and pressing again after a failure cannot make a second job.
    func add(_ print: PrintItem, _ visit: FilesItem, in folder: SessionFolder) throws {
        try Self.put(visit, in: folder, on: &files)
        try Self.put(print, in: folder, on: &prints)
        openVisit = folder
    }

    /// The same for a sheet that waits for money. Nothing of the visit leaves before that is
    /// settled, because it decides which photos the customers get.
    func hold(_ order: OrderItem, _ visit: FilesItem, in folder: SessionFolder) throws {
        try Self.put(visit, in: folder, on: &files)
        try Self.put(order, in: folder, on: &orders)
        openVisit = folder
    }

    func follow(_ order: OrderItem, in folder: SessionFolder) throws {
        try Self.put(order, in: folder, on: &orders)
    }

    /// On disk first. An item with the same id is replaced.
    private static func put<Item: OutboxItem>(
        _ item: Item, in folder: SessionFolder, on list: inout [Errand<Item>]
    ) throws {
        try folder.keep(item)
        let errand = Errand(folder: folder, item: item)
        if let place = list.firstIndex(where: { $0.id == errand.id }) {
            list[place] = errand
        } else {
            list.append(errand)
        }
    }

    /// The customers go on after a restart.
    func reopenVisit(in folder: SessionFolder) {
        openVisit = folder
    }

    /// Nothing more can be bought. An order nobody placed goes out now, and the files of the visit
    /// can be completed.
    func closeVisit() {
        openVisit = nil
    }

    func sendRefusedAgain() {
        refused = []
    }

    // MARK: Rounds

    /// Runs as long as the app.
    func run() async {
        async let prints: Void = repeating(every: .seconds(1)) { await self.sendPrints() }
        async let orders: Void = repeating(every: .seconds(2)) { await self.followOrders() }
        async let files: Void = repeating(every: .seconds(1)) { await self.sendFiles() }
        _ = await (prints, orders, files)
    }

    private func repeating(every pause: Duration, _ round: @MainActor () async -> Bool) async {
        var failures = 0
        while !Task.isCancelled {
            let isFine = await round()
            failures = isFine ? 0 : failures + 1
            try? await Task.sleep(for: isFine ? pause : Retry.delay(afterFailures: failures))
        }
    }

    /// One try for every waiting print. False when one has to be tried again.
    func sendPrints() async -> Bool {
        var isFine = true
        for errand in prints where !refused.contains(errand.id) {
            let item = errand.item
            if await isReopened(item) {
                log.notice("print \(item.id, privacy: .public): another booth has the ticket now")
                finish(errand)
                prints.removeAll { $0.id == errand.id }
                tried.insert(errand.id)
                continue
            }
            do {
                let sheet = try await Self.read(item.sheet, in: errand.folder)
                let job = PrintJob(
                    id: item.id, kind: item.purpose == .extra ? .extra : .package,
                    copies: item.copies, sessionID: item.sessionID)
                try await servers.printer.send(job, sheet: sheet)
                log.notice("print \(item.id, privacy: .public) is at the server")
                finish(errand)
                prints.removeAll { $0.id == errand.id }
            } catch {
                log.error("print \(item.id, privacy: .public): \(Self.words(error), privacy: .public)")
                if Self.isFinal(error) { refused.insert(errand.id) } else { isFine = false }
            }
            tried.insert(errand.id)
        }
        return isFine
    }

    /// A sheet that waited here while staff opened the ticket again would come out twice. Without an
    /// answer it is printed, because the customers wait for it. Extras were paid on their own.
    private func isReopened(_ item: PrintItem) async -> Bool {
        guard item.purpose == .package else { return false }
        return (try? await servers.tickets.isReopened(item.sessionID)) == true
    }

    // MARK: Orders

    /// The customers confirmed extras. More photos that nobody paid for yet go on the same bill, and
    /// that bill replaces the one the counter has.
    func order(
        extraPrints: Int, hasDigital: Bool, sessionID: String, in folder: SessionFolder
    ) async throws -> ExtrasOrder {
        let before = orders.first { $0.folder == folder && $0.item.held != nil }?.item
        var item = OrderItem(
            id: before?.id ?? UUID().uuidString.lowercased(), orderID: nil, extraPrints: 0,
            hasDigital: false, held: before?.held, sessionID: sessionID, createdAt: .now)
        // The answer may get lost, and the old order with it. Then the photos go out alone.
        if before != nil { try follow(item, in: folder) }
        do {
            let order = try await servers.extras.order(
                ExtrasWish(
                    extraPrints: extraPrints, hasDigital: hasDigital,
                    reshootID: item.held?.reshootID, sessionID: sessionID))
            item.orderID = order.id
            item.extraPrints = extraPrints
            item.hasDigital = hasDigital
            // On disk before anyone can pay, so money that came in is never forgotten.
            try follow(item, in: folder)
            return order
        } catch ServerError.refused(let reason) {
            // The server wants no new order, so the old one still counts.
            if let before { try follow(before, in: folder) }
            throw ServerError.refused(reason)
        }
    }

    /// Asks once about every unpaid order, and about old ones only now and then.
    func followOrders() async -> Bool {
        orderRounds += 1
        let asksAll = orderRounds % 15 == 1
        for errand in orders where asksAll || Self.age(errand.item) < Self.freshFor {
            do {
                // Meanwhile the customers may order something else, and then this answer is old.
                guard let isPaid = try await outcome(of: errand),
                    orders.contains(where: { $0 == errand })
                else { continue }
                try end(errand, isPaid: isPaid)
            } catch {
                log.error("order \(errand.id, privacy: .public): \(Self.words(error), privacy: .public)")
                return false
            }
        }
        return true
    }

    /// Paid or not. `nil` while the counter waits for the customers.
    private func outcome(of errand: Errand<OrderItem>) async throws -> Bool? {
        guard let orderID = errand.item.orderID else { return try await placeAlone(errand) }
        do {
            switch try await servers.extras.order(id: orderID).status {
            case .paid: return true
            case .cancelled: return false
            case .awaitingCash, .awaitingPayment:
                return Self.age(errand.item) > Self.longestOrder ? false : nil
            }
        } catch ServerError.refused {
            // The server does not know the order, so nobody can pay it.
            return false
        }
    }

    /// The visit ended without an order for extras, so only the photos are on the bill. `nil` when
    /// the counter has it now, or when it is too early.
    private func placeAlone(_ errand: Errand<OrderItem>) async throws -> Bool? {
        guard errand.folder != openVisit, let held = errand.item.held else { return nil }
        do {
            let order = try await servers.extras.order(
                ExtrasWish(reshootID: held.reshootID, sessionID: errand.item.sessionID))
            guard orders.contains(where: { $0 == errand }) else { return nil }
            var item = errand.item
            item.orderID = order.id
            item.createdAt = .now
            try follow(item, in: errand.folder)
            return nil
        } catch ServerError.refused("invalid_state") {
            // Somebody paid already, and only the answer to the order got lost.
            return true
        } catch ServerError.refused {
            return false
        }
    }

    /// The order made its job ids long ago, so a crash in the middle of this only sends the same
    /// prints once more.
    private func end(_ errand: Errand<OrderItem>, isPaid: Bool) throws {
        let (item, folder) = (errand.item, errand.folder)
        if let held = item.held {
            if !isPaid {
                try folder.useSpareSheet()
                try folder.setAside(photos: held.photos)
            }
            let print = PrintItem(
                id: held.printID, purpose: .package, copies: held.copies,
                sessionID: item.sessionID, sheet: folder.sheetForPrinter)
            try Self.put(print, in: folder, on: &prints)
        }
        if isPaid { try fulfil(errand) }
        finish(errand)
        orders.removeAll { $0.id == errand.id }
        orderEnded(item, isPaid)
    }

    private func fulfil(_ errand: Errand<OrderItem>) throws {
        let (item, folder) = (errand.item, errand.folder)
        // The files may be complete already. Telling the server about the visit again opens them.
        if item.hasDigital,
            var visit = files.first(where: { $0.folder == folder })?.item
                ?? folder.finished(FilesItem.self).first
        {
            visit.hasDigital = true
            try Self.put(visit, in: folder, on: &files)
        }
        if item.extraPrints > 0 {
            let print = PrintItem(
                id: item.id, purpose: .extra, copies: item.extraPrints, sessionID: item.sessionID,
                sheet: folder.sheetForPrinter)
            try Self.put(print, in: folder, on: &prints)
        }
    }

    // MARK: Files

    /// One try for the files of every visit. False when one has to be tried again.
    func sendFiles() async -> Bool {
        for id in files.map({ $0.id }) where !refused.contains(id) {
            guard let errand = files.first(where: { $0.id == id }), !isHeld(errand.folder) else {
                continue
            }
            let mayChange = errand.folder == openVisit || waitsForUpgrade(errand.folder)
            if mayChange && delivered.contains(id) { continue }
            // The print goes first, but a printer that is down does not hold up the files.
            if hasUntriedPrint(errand.folder) { continue }
            do {
                if try await deliver(errand, isLast: !mayChange) {
                    log.notice("files of \(id, privacy: .public) are complete")
                    finish(errand)
                    files.removeAll { $0.id == id }
                } else {
                    delivered.insert(id)
                }
            } catch {
                log.error("\(id, privacy: .public): \(Self.words(error), privacy: .public)")
                if Self.isFinal(error) {
                    refused.insert(id)
                } else {
                    // The others would meet the same silence. Next time another visit is first.
                    if let place = files.firstIndex(where: { $0.id == id }) {
                        files.append(files.remove(at: place))
                    }
                    return false
                }
            }
        }
        return true
    }

    private func isHeld(_ folder: SessionFolder) -> Bool {
        orders.contains { $0.folder == folder && $0.item.held != nil }
    }

    private func waitsForUpgrade(_ folder: SessionFolder) -> Bool {
        orders.contains {
            $0.folder == folder && $0.item.hasDigital && Self.age($0.item) < Self.upgradeWait
        }
    }

    private func hasUntriedPrint(_ folder: SessionFolder) -> Bool {
        prints.contains {
            $0.folder == folder && $0.item.purpose == .package && !tried.contains($0.id)
        }
    }

    /// True when the server has the whole visit. Files it already has are not sent again.
    private func deliver(_ errand: Errand<FilesItem>, isLast: Bool) async throws -> Bool {
        let item = errand.item
        let info = VisitInfo(
            sessionId: item.sessionID, packageId: item.packageID, digitalIncluded: item.hasDigital,
            lang: item.language, shotAt: item.shotAt)
        let state: VisitState
        do {
            state = try await servers.media.open(item.code, info)
        } catch ServerError.refused("visit_complete") {
            return true
        }
        // It was completed before, and only the answer got lost.
        guard state.isReceiving else { return true }

        var all: [VisitFile] = []
        let package = PhotoPackage.with(id: item.packageID)
        let copies = try await DigitalFiles.make(
            in: errand.folder, withGIF: package?.hasGIF == true, withFilm: package?.hasVideo == true)
        for copy in copies {
            let file = try await Self.read(copy.path, in: errand.folder)
            let facts = VisitFile(name: copy.name, bytes: file.count)
            if !state.files.contains(facts) {
                try await servers.media.send(file, name: copy.name, to: item.code)
            }
            all.append(facts)
        }
        guard isLast else { return false }
        try await servers.media.complete(item.code, files: all)
        return true
    }

    /// Away from the main thread, so the mirror of the next customers keeps moving.
    private static func read(_ name: String, in folder: SessionFolder) async throws -> Data {
        try await Task.detached(priority: .utility) { try folder.read(name) }.value
    }

    private func finish<Item>(_ errand: Errand<Item>) {
        do {
            try errand.folder.finish(errand.item)
        } catch {
            // Sent once more after the next start, which the server can tell by the id.
            log.error("\(errand.id, privacy: .public) stays in the outbox: \(Self.words(error), privacy: .public)")
        }
    }

    // MARK: Errors

    /// Trying again would change nothing: the server refuses it, or our own file is gone.
    private static func isFinal(_ error: any Error) -> Bool {
        guard let error = error as? ServerError else { return true }
        switch error {
        // Starting over with the visit puts these right.
        case .refused("files_missing"), .refused("visit_not_found"), .refused("visit_complete"):
            return false
        case .refused: return true
        default: return false
        }
    }

    /// Our own errors can be written down. The system's may hold a path, so only their kind is.
    private static func words(_ error: any Error) -> String {
        error is ServerError ? String(describing: error) : String(describing: type(of: error))
    }

    private static func age(_ order: OrderItem) -> TimeInterval {
        Date.now.timeIntervalSince(order.createdAt)
    }
}
