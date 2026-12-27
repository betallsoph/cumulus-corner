/// A picture the customers can stand in front of. The picture itself lives outside.
public struct BackgroundScene: Codable, Equatable, Identifiable, Sendable {
    /// Saved with the visit, so a scene keeps it for good.
    public var id: String
    public var vi: String
    public var en: String

    public init(id: String, vi: String, en: String) {
        self.id = id
        self.vi = vi
        self.en = en
    }
}
