import Foundation
import Synchronization
@testable import BoothCore
@testable import BoothLink

/// Two ends in memory. A test can cut the wire, as a pulled cable does: nobody is told.
final class MemoryChannel: LinkChannel {
    private struct State {
        var arrived: [Data] = []
        var waiting: CheckedContinuation<Data, any Error>?
        var isClosed = false
        var isCut = false
    }
    private let state = Mutex(State())
    private let other = Mutex<MemoryChannel?>(nil)

    static func pair() -> (MemoryChannel, MemoryChannel) {
        let (a, b) = (MemoryChannel(), MemoryChannel())
        a.other.withLock { $0 = b }
        b.other.withLock { $0 = a }
        return (a, b)
    }

    func send(_ data: Data) {
        guard !state.withLock({ $0.isCut || $0.isClosed }) else { return }
        other.withLock { $0 }?.take(data)
    }

    private func take(_ data: Data) {
        let waiting = state.withLock { state in
            let waiting = state.waiting
            state.waiting = nil
            if waiting == nil { state.arrived.append(data) }
            return waiting
        }
        waiting?.resume(returning: data)
    }

    func receive() async throws -> Data {
        try await withCheckedThrowingContinuation { continuation in
            let answer: Result<Data, any Error>? = state.withLock { state in
                if !state.arrived.isEmpty { return .success(state.arrived.removeFirst()) }
                if state.isClosed { return .failure(LinkError.closed) }
                state.waiting = continuation
                return nil
            }
            if let answer { continuation.resume(with: answer) }
        }
    }

    func close() {
        let isCut = state.withLock { $0.isCut }
        end()
        if !isCut { other.withLock { $0 }?.end() }
    }

    private func end() {
        let waiting = state.withLock { state in
            state.isClosed = true
            defer { state.waiting = nil }
            return state.waiting
        }
        waiting?.resume(throwing: LinkError.closed)
    }

    func cut() {
        state.withLock { $0.isCut = true }
        other.withLock { $0 }?.state.withLock { $0.isCut = true }
    }
}

/// The shop's network in memory: doors with a name and a key, and whoever knocks.
final class MemoryNetwork: LinkDoor, LinkFinder {
    private struct Door {
        var key: LinkKey
        var refused: @Sendable () async -> Void
        var visitors: AsyncStream<any LinkChannel>.Continuation
    }
    private struct State {
        var doors: [String: Door] = [:]
        var channels: [MemoryChannel] = []
        var isDown = false
    }
    private let state = Mutex(State())

    func open(
        for key: LinkKey, as service: String, named name: String,
        refused: @escaping @Sendable () async -> Void,
        visitor: @escaping @Sendable (any LinkChannel) async -> Void
    ) async throws {
        let (stream, visitors) = AsyncStream.makeStream(of: (any LinkChannel).self)
        let place = "\(name).\(service)"
        state.withLock {
            $0.doors[place] = Door(key: key, refused: refused, visitors: visitors)
        }
        defer { state.withLock { $0.doors[place] = nil } }
        await withDiscardingTaskGroup { group in
            for await channel in stream { group.addTask { await visitor(channel) } }
            group.cancelAll()
        }
        try Task.checkCancellation()
    }

    func connect(
        to name: String, of service: String, key: LinkKey, within limit: Duration
    ) async throws -> any LinkChannel {
        let (door, isDown) = state.withLock { ($0.doors["\(name).\(service)"], $0.isDown) }
        guard let door, !isDown else { throw LinkError.closed }
        guard door.key == key else {
            await door.refused()
            throw LinkError.wrongKey
        }
        let (mac, iPad) = MemoryChannel.pair()
        state.withLock { $0.channels.append(mac) }
        door.visitors.yield(mac)
        return iPad
    }

    func pairingBooths() -> AsyncStream<[String]> {
        AsyncStream { names in
            let end = ".\(LinkService.pairing)"
            let look = Task { [self] in
                while !Task.isCancelled {
                    let open = state.withLock { $0.doors.keys.filter { $0.hasSuffix(end) } }
                    names.yield(open.map { String($0.dropLast(end.count)) }.sorted())
                    try? await Task.sleep(for: .milliseconds(10))
                }
            }
            names.onTermination = { _ in look.cancel() }
        }
    }

    /// The cable is pulled.
    func pull() {
        state.withLock { state in
            state.isDown = true
            state.channels.forEach { $0.cut() }
            state.channels = []
        }
    }

    func plugIn() { state.withLock { $0.isDown = false } }
}
