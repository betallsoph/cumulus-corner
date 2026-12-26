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
    nonisolated struct Errand<Item: OutboxItem>: Sendable {
        let folder: SessionFolder
        var item: Item

        var id: String { "\(folder.url.lastPathComponent)/\(Item.kind)-\(item.id)" }
    }

    private(set) var prints: [Errand<PrintItem>] = []
    private(set) var orders: [Errand<OrderItem>] = []
    private(set) var files: [Errand<FilesItem>] = []
    /// The server said no to these. They stay on disk, and staff can have them sent again.
    private(set) var refused: Set<String> = []

    /// Hears about every answer to an order, for the screens.
    @ObservationIgnored var orderChanged: (OrderItem, ExtrasOrder.Status) -> Void = { _, _ in }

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
        try folder.keep(visit)
        try folder.keep(print)
        openVisit = folder
        files.append(Errand(folder: folder, item: visit))
        prints.append(Errand(folder: folder, item: print))
    }

    func follow(_ order: OrderItem, in folder: SessionFolder) throws {
        try folder.keep(order)
        orders.append(Errand(folder: folder, item: order))
    }

    /// Nothing more can be bought, so the files of the visit can be completed.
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

    /// Asks once about every unpaid order, and about old ones only now and then.
    func followOrders() async -> Bool {
        orderRounds += 1
        let asksAll = orderRounds % 15 == 1
        for errand in orders where asksAll || Self.age(errand.item) < Self.freshFor {
            let item = errand.item
            do {
                let status = try await status(of: item)
                switch status {
                case .awaitingCash, .awaitingPayment:
                    guard Self.age(item) > Self.longestOrder else { continue }
                case .paid: try fulfil(errand)
                case .cancelled: break
                }
                finish(errand)
                orders.removeAll { $0.id == errand.id }
                orderChanged(item, status)
            } catch {
                log.error("order \(item.orderID, privacy: .public): \(Self.words(error), privacy: .public)")
                return false
            }
        }
        return true
    }

    private func status(of item: OrderItem) async throws -> ExtrasOrder.Status {
        do {
            return try await servers.extras.order(id: item.orderID).status
        } catch ServerError.refused {
            // The server does not know the order, so nobody can pay it.
            return .cancelled
        }
    }

    /// The money is there. The order made the job id long ago, so a crash in the middle of this
    /// only sends the same print once more.
    private func fulfil(_ errand: Errand<OrderItem>) throws {
        let item = errand.item
        if item.hasDigital {
            if let place = files.firstIndex(where: { $0.folder == errand.folder }) {
                var visit = files[place].item
                visit.hasDigital = true
                try errand.folder.keep(visit)
                files[place].item = visit
            } else if var visit = errand.folder.finished(FilesItem.self).first {
                // The files are complete already. Telling the server about the visit again opens them.
                visit.hasDigital = true
                try errand.folder.keep(visit)
                files.append(Errand(folder: errand.folder, item: visit))
            }
        }
        if item.extraPrints > 0 {
            let print = PrintItem(
                id: item.id, purpose: .extra, copies: item.extraPrints, sessionID: item.sessionID,
                sheet: errand.folder.sheetForPrinter)
            try errand.folder.keep(print)
            let extra = Errand(folder: errand.folder, item: print)
            if !prints.contains(where: { $0.id == extra.id }) { prints.append(extra) }
        }
    }

    /// One try for the files of every visit. False when one has to be tried again.
    func sendFiles() async -> Bool {
        for id in files.map({ $0.id }) where !refused.contains(id) {
            guard let errand = files.first(where: { $0.id == id }) else { continue }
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
        let hasGIF = PhotoPackage.with(id: item.packageID)?.hasGIF == true
        for (name, path) in try await Self.digitalCopies(in: errand.folder, withGIF: hasGIF) {
            let file = try await Self.read(path, in: errand.folder)
            let facts = VisitFile(name: name, bytes: file.count)
            if !state.files.contains(facts) {
                try await servers.media.send(file, name: name, to: item.code)
            }
            all.append(facts)
        }
        guard isLast else { return false }
        try await servers.media.complete(item.code, files: all)
        return true
    }

    /// The sheet, every photo as a JPEG, and the GIF of these. All are made only once.
    private static func digitalCopies(
        in folder: SessionFolder, withGIF: Bool
    ) async throws -> [(name: String, path: String)] {
        try await Task.detached(priority: .utility) {
            () throws -> [(name: String, path: String)] in
            var copies = [(name: SessionFolder.sheet, path: SessionFolder.sheet)]
            for photo in try folder.photos() {
                guard let number = SessionFolder.number(ofPhoto: photo) else { continue }
                let name = "photo-\(number).jpg"
                let path = SessionFolder.digital(name)
                if !folder.has(path) {
                    // A photo that does not open must not hold up the others.
                    guard let copy = try? DigitalPhoto.jpeg(from: folder.read(photo)) else {
                        continue
                    }
                    try folder.saveDigital(copy, as: name)
                }
                copies.append((name: name, path: path))
            }
            guard withGIF else { return copies }
            let gif = SessionFolder.digital("gif-1.gif")
            if !folder.has(gif) {
                let photos = try copies.dropFirst().compactMap {
                    PhotoReader.read(
                        try folder.read($0.path), longestSide: MovingPhoto.longestSide)
                }
                // The photos matter more than the GIF, so they never wait for it.
                guard let file = try? MovingPhoto.gif(of: photos) else { return copies }
                try folder.saveDigital(file, as: "gif-1.gif")
            }
            copies.append((name: "gif-1.gif", path: gif))
            return copies
        }.value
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
