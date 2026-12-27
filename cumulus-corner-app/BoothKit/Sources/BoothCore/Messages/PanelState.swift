/// Everything the iPad needs to show the visit. The Mac sends all of it after every change, so an
/// iPad that was away or restarted is right again with the next one.
public struct PanelState: Codable, Equatable, Sendable {
    /// What stays the same from one visit to the next.
    public struct Booth: Codable, Equatable, Sendable {
        var identity: BoothIdentity
        var mode: BoothMode
        var steps: [FlowStep]
        var features: [Feature]
        var frames: [SheetLayout]
        var scenes: [BackgroundScene]
        var characters: [BoothCharacter]
    }

    public var booth: Booth
    var step: FlowStep
    var choices: Choices
    var interrupted: InterruptedVisit?
    var awayNotice: AwayNotice?
}

extension FlowModel {
    /// For the iPad.
    public var panelState: PanelState {
        PanelState(
            booth: PanelState.Booth(
                identity: booth, mode: mode, steps: journey.steps,
                features: features.sorted { $0.rawValue < $1.rawValue }, frames: layouts,
                scenes: scenes, characters: characters),
            step: step, choices: choices, interrupted: interrupted, awayNotice: awayNotice)
    }

    /// The iPad's own copy. Where a press goes is set with `toMac`.
    public convenience init(_ state: PanelState) {
        let booth = state.booth
        // The initializer of a journey takes no empty list, and this one came over the network.
        self.init(
            journey: booth.steps.isEmpty || Set(booth.steps).count != booth.steps.count
                ? nil : Journey(booth.steps),
            booth: booth.identity, mode: booth.mode, layouts: booth.frames,
            features: Set(booth.features))
        scenes = booth.scenes
        characters = booth.characters
        follow(state)
    }

    /// On the iPad: show what the Mac says. Only the digits being typed are the iPad's own.
    public func follow(_ state: PanelState) {
        let typed = choices.ticket
        step = state.step
        interrupted = state.interrupted
        awayNotice = state.awayNotice
        choices = state.choices
        choices.ticket = typed.following(state.choices.ticket, after: ticketOfTheMac)
        ticketOfTheMac = state.choices.ticket
    }
}
