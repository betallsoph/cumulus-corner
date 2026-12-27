import Foundation

/// A visit whose customers are at the counter to pay for more photos. It is a small file next to the
/// photos, so several can wait at once and nothing has to be kept in step with another place.
public struct AwayVisit: Codable, Equatable, Sendable {
    /// Whoever is away longer gets what the package has. A new ticket code lasts as long.
    public static let longest: TimeInterval = 45 * 60

    public var sessionID: String
    public var leftAt: Date
    /// What `state` looks like inside. Only the writer of `state` knows.
    public var format: Int
    public var state: Data

    public init(sessionID: String, leftAt: Date, format: Int, state: Data) {
        self.sessionID = sessionID
        self.leftAt = leftAt
        self.format = format
        self.state = state
    }
}

extension SessionFolder {
    private var awayFile: URL { url.appending(path: "away.json") }

    /// Call it before the booth is free for others.
    public func keepAway(_ visit: AwayVisit) throws {
        try JSONEncoder().encode(visit).write(to: awayFile, options: .atomic)
    }

    /// `nil` when nobody of this visit is at the counter.
    public var away: AwayVisit? {
        (try? Data(contentsOf: awayFile)).flatMap {
            try? JSONDecoder().decode(AwayVisit.self, from: $0)
        }
    }

    /// The customers are back, or nobody waits for them any more.
    public func endAway() {
        try? FileManager.default.removeItem(at: awayFile)
    }

    public static func away(_ sessionID: String, in root: URL = root) -> SessionFolder? {
        all(in: root).first { $0.away?.sessionID == sessionID }
    }
}
