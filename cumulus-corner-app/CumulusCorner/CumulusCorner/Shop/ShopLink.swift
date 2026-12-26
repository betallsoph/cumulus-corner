import BoothCore
import BoothScreens
import BoothServer
import BoothSheets
import BoothStore
import Foundation
import os

/// Connects the flow to the shop server: the ticket, the print, the extras. What a press means is
/// decided in `BoothCore`; this only carries it out.
final class ShopLink {
    let settings: BoothSettings
    let sender: Sender
    private let flow: FlowModel
    private let pictures: BoothPictures
    private let servers: Servers
    private let log = Logger(subsystem: "com.theCumulusBrand.CumulusCorner", category: "shop")

    init(
        flow: FlowModel, pictures: BoothPictures, settings: BoothSettings, servers: Servers,
        root: URL = SessionFolder.root
    ) {
        self.flow = flow
        self.pictures = pictures
        self.settings = settings
        self.servers = servers
        sender = Sender(servers: servers, root: root)
        sender.orderChanged = { order, status in
            switch status {
            case .paid:
                if let shots = order.shots {
                    flow.reshootPaid(order.orderID, shots: shots)
                } else {
                    flow.choices.addons.payment.markPaid(order.orderID)
                }
            case .cancelled:
                flow.choices.reshoot.payment.markEnded(order.orderID)
                flow.choices.addons.payment.markEnded(order.orderID)
            case .awaitingCash, .awaitingPayment: break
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

    /// The sheet is in the folder. From here on it gets printed, whatever the network does.
    func send(_ folder: SessionFolder, of ticket: Ticket, code: String) throws {
        let print = PrintItem(
            id: UUID().uuidString.lowercased(), purpose: .package, copies: ticket.package.sheets,
            sessionID: ticket.sessionID, sheet: folder.sheetForPrinter)
        let files = FilesItem(
            code: code, sessionID: ticket.sessionID, packageID: ticket.package.id,
            hasDigital: ticket.package.hasDigital, language: ticket.language.rawValue,
            shotAt: Date.now.formatted(.iso8601))
        try sender.add(print, files, in: folder)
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
        guard addons.payment.order == .asking, let ticket = flow.ticket,
            let payWay = addons.payment.way
        else { return }
        // Without a confirmed sheet there is nothing to print again.
        guard let folder, flow.choices.select.isConfirmed else {
            return flow.choices.addons.payment.fail()
        }
        let wish = ExtrasWish(
            extraPrints: addons.extraPrints, hasDigital: addons.wantsDigital, payWay: payWay,
            sessionID: ticket.sessionID)
        await place(wish, of: ticket, in: folder, for: \.addons.payment)
    }

    func placeReshoot(in folder: SessionFolder?) async {
        let reshoot = flow.choices.reshoot
        guard reshoot.payment.order == .asking, let ticket = flow.ticket,
            let payWay = reshoot.payment.way, let wanted = reshoot.wanted
        else { return }
        guard let folder else { return flow.choices.reshoot.payment.fail() }
        let wish = ExtrasWish(reshoot: wanted, payWay: payWay, sessionID: ticket.sessionID)
        await place(wish, of: ticket, in: folder, for: \.reshoot.payment)
    }

    private func place(
        _ wish: ExtrasWish, of ticket: Ticket, in folder: SessionFolder,
        for payment: WritableKeyPath<Choices, Payment>
    ) async {
        do {
            let order = try await servers.extras.order(wish)
            if wish.payWay == .qr && order.bank == nil { throw ServerError.badAnswer }
            // On disk before anyone can pay, so money that came in is never forgotten.
            try sender.follow(
                OrderItem(
                    id: UUID().uuidString.lowercased(), orderID: order.id,
                    extraPrints: wish.extraPrints, hasDigital: wish.hasDigital,
                    shots: wish.reshoot?.shots, sessionID: wish.sessionID, createdAt: .now),
                in: folder)
            guard flow.ticket == ticket else { return }
            let bill = Payment.Bill(
                orderID: order.id, totalVnd: order.totalVnd, way: wish.payWay,
                transferNote: order.bank?.transferNote, qrText: order.bank?.qrPayload)
            try drawCode(of: bill)
            flow.choices[keyPath: payment].wait(for: bill)
        } catch {
            guard !Task.isCancelled else { return }
            log.error("order: \(String(describing: error), privacy: .public)")
            flow.choices[keyPath: payment].fail()
        }
    }

    private func drawCode(of bill: Payment.Bill) throws {
        pictures.payCodes[bill.orderID] = try bill.qrText.flatMap { try QRCode($0).picture() }
    }

    /// After a restart. The codes to pay with are drawn again. Orders that were settled while the
    /// question was on the screen are asked about once more, so the money still counts; nothing
    /// is printed twice, because an order keeps its job id.
    func reopenOrders(in folder: SessionFolder?) {
        var paid: [String] = []
        for payment in [flow.choices.reshoot.payment, flow.choices.addons.payment] {
            switch payment.order {
            case .waiting(let bill): try? drawCode(of: bill)
            case .paid(let bill): paid.append(bill.orderID)
            case .choosing, .asking, .failed, .ended: break
            }
        }
        guard let folder else { return }
        for order in folder.finished(OrderItem.self) where !paid.contains(order.orderID) {
            try? sender.follow(order, in: folder)
        }
    }
}
