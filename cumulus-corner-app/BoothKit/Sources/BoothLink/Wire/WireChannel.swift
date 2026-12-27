import Foundation
import Network
import Security

/// The real connection: TCP inside the shop, encrypted, and only between two devices that know the
/// same key. A message is its length in four bytes and then itself.
///
/// Apple's newer `NetworkConnection` takes certificates but no shared key (looked up on 27/12), so
/// this uses `NWConnection`, as Apple's sample "Building a custom peer-to-peer protocol" does.
final class WireChannel: LinkChannel {
    private let connection: NWConnection
    private static let longest = 16 * 1024 * 1024

    init(_ connection: NWConnection) {
        self.connection = connection
    }

    convenience init(to endpoint: NWEndpoint, key: LinkKey) {
        self.init(NWConnection(to: endpoint, using: Self.parameters(key)))
    }

    static func parameters(_ key: LinkKey) -> NWParameters {
        let tls = NWProtocolTLS.Options()
        let secret = key.secret.withUnsafeBytes { DispatchData(bytes: $0) }
        let name = Data(key.name.utf8).withUnsafeBytes { DispatchData(bytes: $0) }
        sec_protocol_options_add_pre_shared_key(
            tls.securityProtocolOptions, secret as __DispatchData, name as __DispatchData)
        if let suite = tls_ciphersuite_t(rawValue: UInt16(TLS_PSK_WITH_AES_128_GCM_SHA256)) {
            sec_protocol_options_append_tls_ciphersuite(tls.securityProtocolOptions, suite)
        }
        let tcp = NWProtocolTCP.Options()
        // A press is a few bytes and must not wait for more.
        tcp.noDelay = true
        return NWParameters(tls: tls, tcp: tcp)
    }

    /// Until both sides proved that they know the key.
    func open(within limit: Duration) async throws {
        let (states, news) = AsyncStream.makeStream(of: NWConnection.State.self)
        connection.stateUpdateHandler = { news.yield($0) }
        connection.start(queue: DispatchQueue(label: "booth-link"))
        let clock = Task {
            try? await Task.sleep(for: limit)
            news.finish()
        }
        defer {
            clock.cancel()
            connection.stateUpdateHandler = nil
        }
        for await state in states {
            switch state {
            case .ready: return
            case .failed(let error), .waiting(let error):
                // Waiting is for a network that is not there yet. A wrong key stays wrong.
                if case .tls = error {
                    close()
                    throw LinkError.wrongKey
                }
                if case .failed = state { throw LinkError.closed }
            case .cancelled: throw LinkError.closed
            default: break
            }
        }
        close()
        throw LinkError.closed
    }

    func send(_ data: Data) {
        var length = UInt32(data.count).bigEndian
        var message = withUnsafeBytes(of: &length) { Data($0) }
        message.append(data)
        connection.send(
            content: message,
            completion: .contentProcessed { [connection] error in
                if error != nil { connection.cancel() }
            })
    }

    func receive() async throws -> Data {
        let head = try await bytes(4)
        let length = head.reduce(0) { $0 << 8 | Int($1) }
        guard length <= Self.longest else {
            close()
            throw LinkError.broken
        }
        return length == 0 ? Data() : try await bytes(length)
    }

    private func bytes(_ count: Int) async throws -> Data {
        try await withCheckedThrowingContinuation { continuation in
            connection.receive(minimumIncompleteLength: count, maximumLength: count) {
                data, _, _, _ in
                if let data, data.count == count {
                    continuation.resume(returning: data)
                } else {
                    continuation.resume(throwing: LinkError.closed)
                }
            }
        }
    }

    func close() {
        connection.cancel()
    }
}
