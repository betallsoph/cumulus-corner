/// How this Mac runs. Decided once, when the app starts. The word is sent to the iPad, so it never
/// changes meaning.
public enum BoothMode: String, Codable, Equatable, Sendable {
    /// No settings file: any six digits open the booth and nothing is sent.
    case tryOut = "try-out"
    /// Every ticket is checked, and sheets and photos go to the shop server.
    case shop = "shop"
    /// The settings file is there but cannot be used. Nobody gets in, so nobody shoots for free.
    case brokenSettings = "broken-settings"
}
