/// Everything one customer chose, one part per step. A new customer gets a whole new value. All of
/// it is saved while the visit goes on, see `SavedVisit`.
public struct Choices: Codable, Equatable, Sendable {
    public var ticket = TicketEntry()
    public var frame = FrameChoice()
    public var background = BackgroundChoice()
    public var character = CharacterChoice()
    public var shoot = Shooting()
    public var select = PhotoPicks()
    public var reshoot = ReshootChoice()
    public var addons = AddonChoice()
    public var consent = ConsentAnswers()
    /// `nil` until the ticket is in.
    public internal(set) var clock: StepClock?

    public init() {}
}
