import BoothCore
import Foundation

public protocol TicketServer: Sendable {
    /// Trades the six digits for a visit. After a dropped connection the same booth may send the
    /// same code again for two minutes and gets the same visit.
    func redeem(_ code: String) async throws -> Ticket
    /// True once staff opened the ticket of this visit again for another booth. The visit is over
    /// then.
    func isReopened(_ sessionID: String) async throws -> Bool
}

extension GatewayClient: TicketServer {
    public func redeem(_ code: String) async throws -> Ticket {
        struct Redeemed: Decodable {
            var sessionId: String
            var packageId: String
            var people: Int
            var lang: String
        }
        let body = try await call(
            "POST", "api/payment/booth/tickets/redeem", content: .json(["code": code]))
        let redeemed = try read(Redeemed.self, from: body)
        guard let package = PhotoPackage.with(id: redeemed.packageId) else {
            throw ServerError.unknownPackage
        }
        return Ticket(
            sessionID: redeemed.sessionId, package: package, people: redeemed.people,
            language: Language(rawValue: redeemed.lang) ?? .vi)
    }

    public func isReopened(_ sessionID: String) async throws -> Bool {
        struct Session: Decodable {
            var sessionId: String
            var reopenedAt: String?
        }
        // A print waits for this answer, so it gets less time than other calls.
        let body = try await call("GET", "api/payment/booth/sessions/\(sessionID)", seconds: 3)
        let session = try read(Session.self, from: body)
        guard session.sessionId == sessionID else { throw ServerError.badAnswer }
        return session.reopenedAt != nil
    }
}
