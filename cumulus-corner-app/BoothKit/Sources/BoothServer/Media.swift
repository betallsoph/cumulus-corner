import Foundation

public protocol MediaServer: Sendable {
    /// Makes the visit, or changes what is known about it.
    func open(_ code: String, _ info: VisitInfo) async throws -> VisitState
    /// Sending a file again replaces it.
    func send(_ file: Data, name: String, to code: String) async throws
    /// Every file is there. After this nothing about the visit changes.
    func complete(_ code: String, files: [VisitFile]) async throws
}

public struct VisitInfo: Encodable, Equatable, Sendable {
    public var sessionId: String
    public var packageId: String
    public var digitalIncluded: Bool
    public var lang: String
    public var shotAt: String

    public init(
        sessionId: String, packageId: String, digitalIncluded: Bool, lang: String, shotAt: String
    ) {
        self.sessionId = sessionId
        self.packageId = packageId
        self.digitalIncluded = digitalIncluded
        self.lang = lang
        self.shotAt = shotAt
    }
}

public struct VisitFile: Codable, Hashable, Sendable {
    public var name: String
    public var bytes: Int

    public init(name: String, bytes: Int) {
        self.name = name
        self.bytes = bytes
    }
}

public struct VisitState: Decodable, Equatable, Sendable {
    public var state: String
    public var files: [VisitFile]

    public init(state: String, files: [VisitFile]) {
        self.state = state
        self.files = files
    }

    /// Any other word means the visit was completed before.
    public var isReceiving: Bool { state == "receiving" }
}

extension GatewayClient: MediaServer {
    private static func visit(_ code: String) -> String { "api/media/booth/sessions/\(code)" }

    /// The server refuses a file whose type does not fit its name.
    private static func type(of name: String) -> String {
        switch name.split(separator: ".").last {
        case "png": "image/png"
        case "gif": "image/gif"
        case "mp4": "video/mp4"
        default: "image/jpeg"
        }
    }

    public func open(_ code: String, _ info: VisitInfo) async throws -> VisitState {
        let body = try await call("PUT", Self.visit(code), content: .json(info))
        return try read(VisitState.self, from: body)
    }

    public func send(_ file: Data, name: String, to code: String) async throws {
        try await call(
            "PUT", "\(Self.visit(code))/files/\(name)",
            content: Content(type: Self.type(of: name), data: file), seconds: 60)
    }

    public func complete(_ code: String, files: [VisitFile]) async throws {
        try await call("POST", "\(Self.visit(code))/complete", content: .json(["files": files]))
    }
}
