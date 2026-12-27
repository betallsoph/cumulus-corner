import BoothCore
import Foundation
import Network
import os

let log = Logger(subsystem: "com.theCumulusBrand.CumulusCorner", category: "panel")

/// The names the two apps find each other by. Both have to be in `NSBonjourServices` of both apps.
enum LinkService {
    /// One per paired booth. Its name is the id of the pair.
    static let booth = "_cumulus-booth._tcp"
    /// Only there while staff are pairing. Its name is what staff read on the iPad.
    static let pairing = "_cumulus-pair._tcp"
}

/// How the Mac lets the iPad in. The real one is `BonjourDoor`.
protocol LinkDoor: Sendable {
    /// Runs until the surrounding task is cancelled, and gives every connection that knows the
    /// key. `refused` is called for one that does not.
    func open(
        for key: LinkKey, as service: String, named name: String,
        refused: @escaping @Sendable () async -> Void,
        visitor: @escaping @Sendable (any LinkChannel) async -> Void
    ) async throws
}

struct BonjourDoor: LinkDoor {
    func open(
        for key: LinkKey, as service: String, named name: String,
        refused: @escaping @Sendable () async -> Void,
        visitor: @escaping @Sendable (any LinkChannel) async -> Void
    ) async throws {
        let listener = try NWListener(using: WireChannel.parameters(key))
        listener.service = NWListener.Service(name: name, type: service)
        try await Self.run(listener, refused: refused, visitor: visitor)
    }

    /// Also used by the tests, with a listener that is not announced.
    static func run(
        _ listener: NWListener, ready: (@Sendable (NWEndpoint.Port) -> Void)? = nil,
        refused: @escaping @Sendable () async -> Void,
        visitor: @escaping @Sendable (any LinkChannel) async -> Void
    ) async throws {
        enum News: Sendable {
            case visitor(NWConnection)
            case failed(NWError)
        }
        let (stream, news) = AsyncStream.makeStream(of: News.self)
        listener.newConnectionHandler = { news.yield(.visitor($0)) }
        listener.stateUpdateHandler = { [weak listener] state in
            switch state {
            case .ready: if let port = listener?.port { ready?(port) }
            case .failed(let error): news.yield(.failed(error))
            case .cancelled: news.finish()
            default: break
            }
        }
        listener.start(queue: DispatchQueue(label: "booth-door"))
        defer { listener.cancel() }
        try await withThrowingDiscardingTaskGroup { visitors in
            defer { visitors.cancelAll() }
            for await event in stream {
                switch event {
                case .failed(let error): throw error
                case .visitor(let connection):
                    visitors.addTask {
                        let channel = WireChannel(connection)
                        do {
                            try await channel.open(within: .seconds(5))
                        } catch {
                            return await refused()
                        }
                        await visitor(channel)
                        channel.close()
                    }
                }
            }
        }
        // The stream ends when the task is cancelled.
        try Task.checkCancellation()
    }
}
