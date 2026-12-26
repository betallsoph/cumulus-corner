/// The steps a visit can have. The word is saved and sent, so it never changes meaning.
/// A step does not know what comes before or after it: that is `Journey`.
public enum FlowStep: String, CaseIterable, Codable, Identifiable, Sendable {
    case ticket = "ticket"
    case frame = "frame"
    case background = "background"
    case character = "character"
    case shoot = "shoot"
    case select = "select"
    case addons = "addons"
    case consent = "consent"
    case done = "done"

    public var id: String { rawValue }

    /// The camera starts a little before the shooting step, so nobody waits for it there.
    public var needsCamera: Bool { [.background, .character, .shoot].contains(self) }

    /// The customers see themselves on the big screen.
    public var showsMirror: Bool { [.background, .character, .shoot].contains(self) }
}
