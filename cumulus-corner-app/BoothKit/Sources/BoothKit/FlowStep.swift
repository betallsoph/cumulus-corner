/// The screens of one visit, in order. Only the order: no rule about time, photos or money.
public enum FlowStep: Int, CaseIterable, Identifiable, Sendable {
    case ticket
    case frame
    case background
    case character
    case shoot
    case select
    case addons
    case consent
    case done

    public var id: Int { rawValue }
    public var next: FlowStep? { FlowStep(rawValue: rawValue + 1) }
    public var previous: FlowStep? { FlowStep(rawValue: rawValue - 1) }
}
