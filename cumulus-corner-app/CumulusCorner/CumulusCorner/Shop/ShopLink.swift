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
    private let log = Logger(subsystem: "com.theCumulusBrand.CumulusCorner", category: "shop")

    init(
        flow: FlowModel, settings: BoothSettings, servers: Servers,
        root: URL = SessionFolder.root
    ) {
        self.flow = flow
        self.settings = settings
        self.servers = servers
        sender = Sender(servers: servers, root: root)
        sender.orderEnded = { order, isPaid in
            // Money for the last customers changes nothing for the next.
            guard order.sessionID == flow.ticket?.sessionID else { return }
            if order.held != nil { flow.choices.reshoot.settle(isPaid: isPaid) }
            guard let orderID = order.orderID else { return }
            if isPaid {
                flow.choices.addons.payment.markPaid(orderID)
            } else {
                flow.choices.addons.payment.markEnded(orderID)
            }
        }
    }

    // MARK: Ticket

    func checkTicket() async {
        guard flow.choices.ticket.check == .asking else { return }
        do {
            let ticket = try await servers.tickets.redeem(flow.choices.ticket.digits)
            guard !Task.isCancelled else { return }
            flow.open(with: ticket)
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

    /// More photos that still have to be paid.
    struct Owed {
        var reshoot: Reshoot
        var photos: [Int]
    }

    /// The sheet is in the folder. From here on it gets printed, whatever the network does. With
    /// something owed there are two sheets, and the counter decides which one.
    func send(_ folder: SessionFolder, of ticket: Ticket, code: String, owed: Owed?) throws {
        let printID = UUID().uuidString.lowercased()
        let copies = ticket.package.sheets
        let files = FilesItem(
            code: code, sessionID: ticket.sessionID, packageID: ticket.package.id,
            hasDigital: ticket.package.hasDigital, language: ticket.language.rawValue,
            shotAt: Date.now.formatted(.iso8601))
        if let owed {
            let held = HeldSheet(
                reshootID: owed.reshoot.id, photos: owed.photos, printID: printID, copies: copies)
            let order = OrderItem(
                id: UUID().uuidString.lowercased(), orderID: nil, extraPrints: 0,
                hasDigital: false, held: held, sessionID: ticket.sessionID, createdAt: .now)
            try sender.hold(order, files, in: folder)
        } else {
            let print = PrintItem(
                id: printID, purpose: .package, copies: copies, sessionID: ticket.sessionID,
                sheet: folder.sheetForPrinter)
            try sender.add(print, files, in: folder)
        }
        // The machine finished this visit alone, so nobody is there to buy anything.
        if flow.isLast { sender.closeVisit() }
    }

    // MARK: Extras and more photos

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
        // Without a confirmed sheet there is nothing to print again. An order that comes before the
        // sheet is on disk would miss what is owed for more photos.
        for _ in 0..<100 where folder?.hasPackagePrint == false && !Task.isCancelled {
            try? await Task.sleep(for: .milliseconds(100))
        }
        guard !Task.isCancelled else { return }
        guard let folder, flow.choices.select.isConfirmed, folder.hasPackagePrint else {
            return flow.choices.addons.payment.fail()
        }
        do {
            let order = try await sender.order(
                extraPrints: addons.extraPrints, hasDigital: addons.wantsDigital,
                sessionID: ticket.sessionID, in: folder)
            guard flow.ticket == ticket else { return }
            flow.choices.addons.payment.wait(
                for: Payment.Bill(orderID: order.id, totalVnd: order.totalVnd))
        } catch {
            guard !Task.isCancelled else { return }
            log.error("order: \(String(describing: error), privacy: .public)")
            flow.choices.addons.payment.fail()
        }
    }

    /// After a restart. Orders that ended while the question was on the screen are asked about once
    /// more, so the screens hear of the money; nothing is printed twice, because an order keeps its
    /// job ids.
    func reopenVisit(in folder: SessionFolder?) {
        guard let folder else { return }
        if !flow.isLast { sender.reopenVisit(in: folder) }
        let known = flow.choices.addons.payment.isPaid ? flow.choices.addons.payment.bill : nil
        for order in folder.finished(OrderItem.self)
        where order.orderID != nil && order.orderID != known?.orderID {
            try? sender.follow(order, in: folder)
        }
    }
}
