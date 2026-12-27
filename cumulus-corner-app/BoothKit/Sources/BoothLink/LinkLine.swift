import Foundation

/// How long things may take. Shorter in tests.
public struct LinkTiming: Sendable {
    /// Each side says something this often, even when nothing happens.
    public var beat = Duration.seconds(1)
    /// Without hearing anything for so long the connection is given up. A pulled cable says nothing.
    public var silence = Duration.seconds(3)
    /// For one try to connect.
    public var connecting = Duration.seconds(5)
    /// Between two tries.
    public var rest = Duration.milliseconds(500)
    /// How long a pairing code is good for.
    public var pairing = Duration.seconds(120)

    public init() {}
}

/// A channel that carries messages, and notices when nobody is there any more. An empty message is
/// a sign of life.
@MainActor
final class LinkLine {
    private let channel: any LinkChannel
    private let heard: () -> Void
    private var lastHeard = ContinuousClock.now
    private var beat: Task<Void, Never>?

    init(_ channel: any LinkChannel, timing: LinkTiming, heard: @escaping () -> Void = {}) {
        self.channel = channel
        self.heard = heard
        beat = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: timing.beat)
                guard let self, !Task.isCancelled else { return }
                if self.lastHeard.duration(to: .now) > timing.silence { return self.close() }
                channel.send(Data())
            }
        }
    }

    func send(_ message: some Encodable) throws {
        channel.send(try JSONEncoder().encode(message))
    }

    /// Throws when the connection is gone or the surrounding task is cancelled.
    func next<Message: Decodable>(_ type: Message.Type = Message.self) async throws -> Message {
        let channel = channel
        while true {
            let data = try await withTaskCancellationHandler {
                try await channel.receive()
            } onCancel: {
                channel.close()
            }
            lastHeard = .now
            heard()
            guard !data.isEmpty else { continue }
            guard let message = try? JSONDecoder().decode(Message.self, from: data) else {
                throw LinkError.broken
            }
            return message
        }
    }

    func close() {
        beat?.cancel()
        channel.close()
    }
}
