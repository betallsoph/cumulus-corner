/// The steps of one visit, in order. Each package may have its own list one day.
public struct Journey: Equatable, Sendable {
    public let steps: [FlowStep]

    public static let standard = Journey([
        .ticket, .frame, .background, .character, .shoot, .select, .addons, .consent, .done,
    ])

    /// Without a step that would be empty in this booth.
    public static func of(_ features: Set<Feature>) -> Journey {
        let isEmpty = features.isDisjoint(with: [.character, .poseGame])
        return isEmpty ? Journey(standard.steps.filter { $0 != .character }) : standard
    }

    /// At least one step, and no step twice.
    public init(_ steps: [FlowStep]) {
        precondition(!steps.isEmpty && Set(steps).count == steps.count)
        self.steps = steps
    }

    public var first: FlowStep { steps[0] }
    public var last: FlowStep { steps[steps.count - 1] }

    /// 1 for the first step.
    public func position(of step: FlowStep) -> Int? {
        steps.firstIndex(of: step).map { $0 + 1 }
    }

    public func next(after step: FlowStep) -> FlowStep? {
        guard let index = steps.firstIndex(of: step), index + 1 < steps.count else { return nil }
        return steps[index + 1]
    }

    public func previous(before step: FlowStep) -> FlowStep? {
        guard let index = steps.firstIndex(of: step), index > 0 else { return nil }
        return steps[index - 1]
    }
}
