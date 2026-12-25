import BoothServer
import Foundation
import Network
import Testing
@testable import CumulusCorner

/// One call over a real connection, from inside the real app. It shows what no fake can: the
/// sandbox and App Transport Security let the app reach an address in the shop, and the system
/// passes the key on, although Apple reserves that header.
struct NetworkTests {
    @Test func theAppReachesAServerInTheShop() async throws {
        let server = try TinyServer()
        let port = try await server.start()
        defer { server.stop() }

        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        try Data(#"{"gateway":"http://127.0.0.1:\#(port)","deviceKey":"ccd_secret","booth":1}"#.utf8)
            .write(to: folder.appending(path: "booth.json"))
        let settings = try #require(try BoothSettings.read(in: folder))

        let sheet = Data(repeating: 7, count: 3_000_000)
        try await GatewayClient(settings).send(
            PrintJob(id: "job-1", kind: .package, copies: 2, sessionID: "ses_1"), sheet: sheet)
        let (head, size) = try #require(server.request)
        #expect(head.hasPrefix("PUT /api/print/booth/jobs/job-1?copies=2&kind=package&sessionId=ses_1 HTTP/1.1"))
        let lines = head.lowercased().components(separatedBy: "\r\n")
        #expect(lines.contains("authorization: device ccd_secret"))
        #expect(lines.contains("content-type: image/png"))
        #expect(lines.contains("content-length: 3000000") && size == sheet.count)
    }
}

/// Listens on this Mac only, takes one request and answers 201.
private final class TinyServer: @unchecked Sendable {
    /// Everything below is only touched on this queue.
    private let queue = DispatchQueue(label: "tiny-server")
    private let listener: NWListener
    private var received = Data()
    private var found: (head: String, size: Int)?

    init() throws {
        let options = NWParameters.tcp
        options.requiredInterfaceType = .loopback
        listener = try NWListener(using: options, on: .any)
    }

    var request: (head: String, size: Int)? { queue.sync { found } }

    func start() async throws -> UInt16 {
        listener.newConnectionHandler = { [self] connection in
            connection.start(queue: queue)
            read(connection)
        }
        return try await withCheckedThrowingContinuation { reply in
            listener.stateUpdateHandler = { [self] state in
                switch state {
                case .ready:
                    listener.stateUpdateHandler = nil
                    reply.resume(returning: listener.port?.rawValue ?? 0)
                case .failed(let error):
                    listener.stateUpdateHandler = nil
                    reply.resume(throwing: error)
                default: break
                }
            }
            listener.start(queue: queue)
        }
    }

    func stop() { listener.cancel() }

    private func read(_ connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { [self] data, _, isDone, _ in
            received.append(data ?? Data())
            if let end = received.firstRange(of: Data("\r\n\r\n".utf8)) {
                let head = String(decoding: received[..<end.lowerBound], as: UTF8.self)
                let size = received.count - end.upperBound
                if size >= Self.length(in: head) {
                    found = (head, size)
                    let answer = "HTTP/1.1 201 Created\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}"
                    connection.send(
                        content: Data(answer.utf8), isComplete: true,
                        completion: .contentProcessed { _ in connection.cancel() })
                    return
                }
            }
            if !isDone { read(connection) }
        }
    }

    private static func length(in head: String) -> Int {
        for line in head.components(separatedBy: "\r\n") {
            let parts = line.split(separator: ":", maxSplits: 1)
            if parts.count == 2, parts[0].lowercased() == "content-length" {
                return Int(parts[1].trimmingCharacters(in: .whitespaces)) ?? 0
            }
        }
        return 0
    }
}
