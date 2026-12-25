import BoothCore
import Foundation

public protocol ExtrasServer: Sendable {
    func prices() async throws -> AddonPrices
    func order(_ wish: ExtrasWish) async throws -> ExtrasOrder
    func order(id: String) async throws -> ExtrasOrder
}

/// What the customers want to buy.
public struct ExtrasWish: Equatable, Sendable {
    public var extraPrints: Int
    public var hasDigital: Bool
    public var payWay: AddonChoice.PayWay
    public var sessionID: String

    public init(extraPrints: Int, hasDigital: Bool, payWay: AddonChoice.PayWay, sessionID: String) {
        self.extraPrints = extraPrints
        self.hasDigital = hasDigital
        self.payWay = payWay
        self.sessionID = sessionID
    }
}

public struct ExtrasOrder: Decodable, Equatable, Sendable {
    public enum Status: String, Decodable, Sendable {
        case awaitingCash = "awaiting_cash"
        case awaitingPayment = "awaiting_payment"
        case paid
        case cancelled
    }

    public struct Bank: Decodable, Equatable, Sendable {
        /// The text inside the QR code.
        public var qrPayload: String
        public var transferNote: String

        public init(qrPayload: String, transferNote: String) {
            self.qrPayload = qrPayload
            self.transferNote = transferNote
        }
    }

    public var id: String
    public var totalVnd: Int
    public var status: Status
    public var bank: Bank?

    public init(id: String, totalVnd: Int, status: Status, bank: Bank?) {
        self.id = id
        self.totalVnd = totalVnd
        self.status = status
        self.bank = bank
    }
}

/// The item names of `shared-contracts/data/addons.json`. Shooting again is on that list too,
/// but how it works in the booth is not decided, so the app does not offer it.
private enum Extra {
    static let print = "extra_print"
    static let digital = "digital_upgrade"
}

extension GatewayClient: ExtrasServer {
    private static let extras = "api/payment/booth"

    public func prices() async throws -> AddonPrices {
        struct Catalog: Decodable {
            struct Item: Decodable {
                var id: String
                var priceVnd: Int
                var maxPerOrder: Int
            }
            var items: [Item]
        }
        let items = try read(
            Catalog.self, from: await call("GET", "\(Self.extras)/catalog")).items
        let print = items.first { $0.id == Extra.print }
        let digital = items.first { $0.id == Extra.digital }
        return AddonPrices(
            extraPrintVnd: print?.priceVnd, maxExtraPrints: print?.maxPerOrder ?? 0,
            digitalVnd: digital?.priceVnd)
    }

    public func order(_ wish: ExtrasWish) async throws -> ExtrasOrder {
        struct Request: Encodable {
            struct Item: Encodable {
                var id: String
                var quantity: Int
            }
            var items: [Item] = []
            var paymentMethod: String
            var sessionId: String
        }
        var request = Request(
            paymentMethod: wish.payWay == .qr ? "qr" : "cash", sessionId: wish.sessionID)
        if wish.extraPrints > 0 {
            request.items.append(.init(id: Extra.print, quantity: wish.extraPrints))
        }
        if wish.hasDigital { request.items.append(.init(id: Extra.digital, quantity: 1)) }
        // Making a bank code can take the server a few seconds.
        let body = try await call(
            "POST", "\(Self.extras)/addons", content: .json(request), seconds: 20)
        return try read(ExtrasOrder.self, from: body)
    }

    public func order(id: String) async throws -> ExtrasOrder {
        try read(ExtrasOrder.self, from: await call("GET", "\(Self.extras)/addons/\(id)"))
    }
}
