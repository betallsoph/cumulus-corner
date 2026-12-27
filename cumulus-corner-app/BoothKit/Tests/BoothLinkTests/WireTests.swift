import Foundation
import Network
import Testing
@testable import BoothCore
@testable import BoothLink

/// The real connection, inside this Mac and without being announced to the network.
@Suite(.timeLimit(.minutes(1)))
struct WireTests {
    private static let key = LinkKey(
        LinkPair(id: "pair", booth: BoothIdentity(number: 1), key: Data(repeating: 9, count: 32)))

    /// A door that sends everything back, and what it saw.
    private func withEcho(
        _ test: (NWEndpoint, AsyncStream<String>) async throws -> Void
    ) async throws {
        let listener = try NWListener(using: WireChannel.parameters(Self.key), on: .any)
        let (ports, port) = AsyncStream.makeStream(of: NWEndpoint.Port.self)
        let (seen, sees) = AsyncStream.makeStream(of: String.self)
        let door = Task {
            try await BonjourDoor.run(
                listener, ready: { port.yield($0) }, refused: { sees.yield("refused") }
            ) { channel in
                sees.yield("visitor")
                while let data = try? await channel.receive() { channel.send(data) }
                sees.yield("gone")
            }
        }
        defer { door.cancel() }
        let found = try #require(await ports.first { _ in true })
        try await test(.hostPort(host: "127.0.0.1", port: found), seen)
    }

    @Test func messagesOfEverySizeArriveWholeAndInOrder() async throws {
        try await withEcho { address, seen in
            let channel = WireChannel(to: address, key: Self.key)
            try await channel.open(within: .seconds(10))
            let messages = [0, 1, 4, 70_000, 3_000_000, 5].map { count in
                Data((0..<count).map { UInt8(truncatingIfNeeded: $0 &* 31) })
            }
            for message in messages { channel.send(message) }
            for message in messages { #expect(try await channel.receive() == message) }
            channel.close()
            await #expect(throws: LinkError.closed) { try await channel.receive() }
            var news = seen.makeAsyncIterator()
            #expect(await news.next() == "visitor")
            #expect(await news.next() == "gone")
        }
    }

    @Test func anotherKeyDoesNotOpenTheDoor() async throws {
        try await withEcho { address, seen in
            for wrong in [LinkKey(code: "123456"), LinkKey(LinkPair(id: "pair", booth: BoothIdentity(number: 1), key: Data(repeating: 8, count: 32)))] {
                let channel = WireChannel(to: address, key: wrong)
                await #expect(throws: LinkError.wrongKey) {
                    try await channel.open(within: .seconds(10))
                }
            }
            var news = seen.makeAsyncIterator()
            #expect(await news.next() == "refused")
            #expect(await news.next() == "refused")
        }
    }

    @Test func nobodyThereIsNotAWrongKey() async throws {
        let channel = WireChannel(to: .hostPort(host: "127.0.0.1", port: 9), key: Self.key)
        await #expect(throws: LinkError.closed) {
            try await channel.open(within: .milliseconds(500))
        }
    }

    @Test func bothHalvesMakeTheSameKeyAndNobodyElseDoes() throws {
        let (mac, iPad, other) = (PairSecret(), PairSecret(), PairSecret())
        let key = try mac.key(with: iPad.publicKey, id: "a")
        #expect(try iPad.key(with: mac.publicKey, id: "a") == key && key.count == 32)
        #expect(try other.key(with: mac.publicKey, id: "a") != key)
        #expect(try iPad.key(with: mac.publicKey, id: "b") != key)
        #expect(throws: (any Error).self) { try mac.key(with: Data([1, 2, 3]), id: "a") }
    }

    @Test func thePairIsKeptForThisDeviceAlone() throws {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let file = PairFile(in: folder)
        #expect(file.read() == nil)
        let pair = LinkPair(id: "a", booth: BoothIdentity(number: 3), key: Data([1, 2]))
        try file.save(pair)
        #expect(file.read() == pair)
        let url = folder.appending(path: PairFile.name)
        let rights = try FileManager.default.attributesOfItem(atPath: url.path)[.posixPermissions]
        #expect(rights as? Int == 0o600)
        #expect(try url.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
        file.remove()
        #expect(file.read() == nil)
    }
}
