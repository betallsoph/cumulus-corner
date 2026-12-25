import Foundation

public protocol PrintServer: Sendable {
    /// Returns once the shop server has the sheet safely on its disk. The same id again is
    /// answered in the same way and never printed again.
    func send(_ job: PrintJob, sheet: Data) async throws
}

public struct PrintJob: Equatable, Sendable {
    public enum Kind: String, Sendable {
        case package
        case extra
    }

    public var id: String
    public var kind: Kind
    public var copies: Int
    public var sessionID: String

    public init(id: String, kind: Kind, copies: Int, sessionID: String) {
        self.id = id
        self.kind = kind
        self.copies = copies
        self.sessionID = sessionID
    }
}

extension GatewayClient: PrintServer {
    public func send(_ job: PrintJob, sheet: Data) async throws {
        try await call(
            "PUT", "api/print/booth/jobs/\(job.id)",
            query: [
                URLQueryItem(name: "copies", value: "\(job.copies)"),
                URLQueryItem(name: "kind", value: job.kind.rawValue),
                URLQueryItem(name: "sessionId", value: job.sessionID),
            ],
            content: Content(type: "image/png", data: sheet), seconds: 30)
    }
}
