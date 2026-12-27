import BoothCore
import BoothServer
import BoothStore
import Foundation
import os

/// Connects the flow to the shop server: the ticket, the print, the extras. What a press means is
/// decided in `BoothCore`; this only carries it out.
final class ShopLink {
    let settings: BoothSettings
    let sender: Sender
    private let flow: FlowModel
    private let servers: Servers
    private let root: URL
    private let log = Logger(subsystem: "com.theCumulusBrand.CumulusCorner", category: "shop")

    init(
        flow: FlowModel, settings: BoothSettings, servers: Servers,
        root: URL = SessionFolder.root
    ) {
        self.flow = flow
        self.settings = settings
        self.servers = servers
        self.root = root
        sender = Sender(servers: servers, root: root)
        sender.orderChanged = { order, status in
            switch status {
            case .paid: flow.choices.addons.payment.markPaid(order.orderID)
            case .cancelled: flow.choices.addons.payment.markEnded(order.orderID)
            case .awaitingCash, .awaitingPayment: break
            }
        }
    }

    // MARK: Ticket

    func checkTicket() async {
        guard flow.choices.ticket.check == .asking else { return }
        do {
            let redeemed = try await servers.tickets.redeem(flow.choices.ticket.digits)
            guard !Task.isCancelled else { return }
            if let shots = redeemed.reshootShots {
                comeBack(redeemed.ticket, shots: shots)
            } else {
                flow.open(with: redeemed.ticket)
            }
        } catch {
            guard !Task.isCancelled else { return }
            log.error("ticket: \(String(describing: error), privacy: .public)")
            flow.choices.ticket.refuse(Self.reason(error))
        }
    }

    private static func reason(_ error: any Error) -> TicketEntry.Check {
        guard let error = error as? ServerError else { return .needsStaff }
        switch error {
        case .ticketNotUsable: return .wrong
        case .tooManyAttempts(let seconds): return .locked(seconds)
        // The code may be used up by now, but the same booth can send it again for two minutes.
        case .noAnswer, .badAnswer: return .noAnswer
        case .refused("reshoot_not_paid"): return .reshootNotPaid
        case .refused("other_booth"): return .otherBooth
        case .notAllowed, .unknownPackage, .refused: return .needsStaff
        }
    }

    func waitForUnlock() async {
        while flow.choices.ticket.isLocked {
            try? await Task.sleep(for: .seconds(1))
            guard !Task.isCancelled else { return }
            flow.choices.ticket.tick()
        }
    }

    /// The customers paid for more photos. `Studio` loads the ones they have.
    private func comeBack(_ ticket: Ticket, shots: Int) {
        let folder = awayFolder(of: ticket)
        guard let folder, let visit = Self.visit(in: folder),
            flow.comeBack(
                to: visit, photoCount: (try? folder.photos().count) ?? 0, reshootShots: shots)
        else {
            log.error("no visit to come back to")
            return flow.choices.ticket.refuse(.visitGone)
        }
        log.notice("customers are back for \(shots) more photos")
    }

    func awayFolder(of ticket: Ticket) -> SessionFolder? {
        SessionFolder.away(ticket.sessionID, in: root)
    }

    /// `nil` when another version of the app wrote it.
    private static func visit(in folder: SessionFolder) -> SavedVisit? {
        guard let away = folder.away, away.format == SavedVisit.format else { return nil }
        return try? JSONDecoder().decode(SavedVisit.self, from: away.state)
    }

    /// Visits whose customers did not come back in time.
    func overdueVisits(at time: Date = .now) -> [(folder: SessionFolder, visit: SavedVisit?)] {
        SessionFolder.all(in: root).compactMap { folder in
            guard let away = folder.away, time.timeIntervalSince(away.leftAt) > AwayVisit.longest,
                away.sessionID != flow.interrupted?.ticket?.sessionID
            else { return nil }
            return (folder: folder, visit: Self.visit(in: folder))
        }
    }

    // MARK: After a restart

    /// Staff may open the ticket again at any time while the question is on the screen.
    func watchInterruptedVisit() async {
        while flow.interrupted != nil && !Task.isCancelled {
            await askAboutInterruptedVisit()
            try? await Task.sleep(for: .seconds(5))
        }
    }

    /// Without an answer the question stays on the screen, and the customers may still go on.
    func askAboutInterruptedVisit() async {
        guard let session = flow.interrupted?.ticket?.sessionID else { return }
        do {
            let isReopened = try await servers.tickets.isReopened(session)
            guard flow.interrupted?.ticket?.sessionID == session else { return }
            if isReopened { log.notice("the ticket was opened again elsewhere") }
            flow.settleInterrupted(isReopened: isReopened)
        } catch ServerError.refused {
            // A visit the server does not know cannot be in another booth either.
            flow.settleInterrupted(isReopened: false)
        } catch {
            log.error("interrupted visit: \(String(describing: error), privacy: .public)")
        }
    }

    // MARK: Print and digital files

    /// The sheet is in the folder. From here on it gets printed, whatever the network does. A visit
    /// is over when its customers can buy nothing more.
    func send(
        _ folder: SessionFolder, of ticket: Ticket, code: String, isOver: Bool = false
    ) throws {
        let print = PrintItem(
            id: UUID().uuidString.lowercased(), purpose: .package, copies: ticket.package.sheets,
            sessionID: ticket.sessionID, sheet: folder.sheetForPrinter)
        let files = FilesItem(
            code: code, sessionID: ticket.sessionID, packageID: ticket.package.id,
            hasDigital: ticket.package.hasDigital, language: ticket.language.rawValue,
            shotAt: Date.now.formatted(.iso8601))
        try sender.add(print, files, in: folder, isOver: isOver)
    }

    // MARK: Extras

    /// Asked anew on every visit to a step that sells something, unless the prices are already
    /// there.
    func readPrices() async {
        guard [.select, .addons].contains(flow.step), let ticket = flow.ticket,
            flow.choices.addons.prices == nil
        else { return }
        flow.choices.addons.offer = .asking
        var offer = AddonChoice.Offer.closed
        do {
            var prices = try await servers.extras.prices()
            guard !Task.isCancelled else { return }
            flow.choices.reshoot.offers = prices.reshoots
            // Only what the customers do not have yet, and what the shop can hand over.
            if ticket.package.hasDigital || settings.downloadPage == nil { prices.digitalVnd = nil }
            if prices.extraPrintVnd != nil || prices.digitalVnd != nil { offer = .open(prices) }
        } catch {
            log.error("prices: \(String(describing: error), privacy: .public)")
        }
        guard !Task.isCancelled else { return }
        flow.choices.addons.offer = offer
    }

    func placeOrder(in folder: SessionFolder?) async {
        let addons = flow.choices.addons
        guard addons.payment.order == .asking, let ticket = flow.ticket else { return }
        // Without a confirmed sheet there is nothing to print again.
        guard let folder, flow.choices.select.isConfirmed else {
            return flow.choices.addons.payment.fail()
        }
        let wish = ExtrasWish(
            extraPrints: addons.extraPrints, hasDigital: addons.wantsDigital,
            sessionID: ticket.sessionID)
        do {
            let order = try await servers.extras.order(wish)
            // On disk before anyone can pay, so money that came in is never forgotten.
            try sender.follow(
                OrderItem(
                    id: UUID().uuidString.lowercased(), orderID: order.id,
                    extraPrints: wish.extraPrints, hasDigital: wish.hasDigital,
                    sessionID: wish.sessionID, createdAt: .now),
                in: folder)
            guard flow.ticket == ticket else { return }
            flow.choices.addons.payment.wait(
                for: Payment.Bill(orderID: order.id, totalVnd: order.totalVnd))
        } catch {
            guard !Task.isCancelled else { return }
            log.error("order: \(String(describing: error), privacy: .public)")
            flow.choices.addons.payment.fail()
        }
    }

    /// The customers pay at the counter, so their visit goes to disk and the booth is free for
    /// others.
    func placeReshoot(in folder: SessionFolder?) async {
        guard flow.choices.reshoot.order == .asking, let ticket = flow.ticket,
            let wanted = flow.choices.reshoot.wanted
        else { return }
        // Without photos there is nothing to come back to.
        guard let folder else { return flow.choices.reshoot.fail() }
        do {
            let order = try await servers.extras.order(
                ExtrasWish(reshoot: wanted, sessionID: ticket.sessionID))
            guard flow.ticket == ticket, let visit = flow.visitToSetAside else { return }
            try folder.keepAway(
                AwayVisit(
                    sessionID: ticket.sessionID, leftAt: .now, format: SavedVisit.format,
                    state: JSONEncoder().encode(visit)))
            log.notice("customers left to pay for more photos")
            flow.leave(toPay: order.totalVnd)
        } catch {
            guard !Task.isCancelled else { return }
            log.error("more photos: \(String(describing: error), privacy: .public)")
            flow.choices.reshoot.fail()
        }
    }

    /// After a restart. Orders that were settled while the question was on the screen are asked
    /// about once more, so the money still counts; nothing is printed twice, because an order
    /// keeps its job id.
    func reopenOrders(in folder: SessionFolder?) {
        guard let folder else { return }
        var paid: String?
        if case .paid(let bill) = flow.choices.addons.payment.order { paid = bill.orderID }
        for order in folder.finished(OrderItem.self) where order.orderID != paid {
            try? sender.follow(order, in: folder)
        }
    }
}
