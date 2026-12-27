/// Somebody who can stand next to the customers. The pictures live outside.
public struct BoothCharacter: Codable, Equatable, Identifiable, Sendable {
    /// Saved with the visit, so a character keeps it for good.
    public var id: String
    public var vi: String
    public var en: String

    public init(id: String, vi: String, en: String) {
        self.id = id
        self.vi = vi
        self.en = en
    }
}
