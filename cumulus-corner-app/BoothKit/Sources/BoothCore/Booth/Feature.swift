/// Something a booth can leave out, because its Mac is too weak for it or the shop does not want
/// it. The word is written in `booth.json`, so it never changes meaning.
public enum Feature: String, CaseIterable, Codable, Sendable {
    /// A ready-made character stands next to the customers.
    case character = "character"
    /// Customers who copy a pose do not wait for the whole countdown.
    case poseGame = "pose-game"
    /// Customers can have the skin of their faces smoothed.
    case smoothSkin = "smooth-skin"
    /// The whole visit as a short, fast film.
    case video = "video"

    /// Where `booth.json` does not say anything.
    public static let standard = Set(allCases)
}
