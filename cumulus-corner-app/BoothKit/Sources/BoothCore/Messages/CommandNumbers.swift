/// One press on its way from the iPad to the Mac.
public struct NumberedCommand: Codable, Equatable, Sendable {
    public var number: Int
    /// Where the visit was on the iPad. By the time the press arrives it may be further, and then
    /// the press was meant for something that is gone.
    public var step: FlowStep
    public var command: PanelCommand
}

/// The iPad's side. Keeps every press until the Mac has it, so it can be sent again after the
/// connection broke.
public struct CommandOutbox: Equatable, Sendable {
    public private(set) var waiting: [NumberedCommand] = []
    private var last = 0

    public init() {}

    public mutating func add(_ command: PanelCommand, at step: FlowStep) -> NumberedCommand {
        last += 1
        let numbered = NumberedCommand(number: last, step: step, command: command)
        waiting.append(numbered)
        return numbered
    }

    public mutating func arrived(upTo number: Int) {
        waiting.removeAll { $0.number <= number }
    }
}

/// The Mac's side. The same press sent twice counts once.
public struct CommandInbox: Equatable, Sendable {
    /// Told to the iPad with every state.
    public private(set) var last = 0
    private var launch: String?

    public init() {}

    /// An iPad app that was started again counts from 1 again.
    public mutating func begin(launch: String) {
        guard launch != self.launch else { return }
        self.launch = launch
        last = 0
    }

    public mutating func isNew(_ command: NumberedCommand) -> Bool {
        guard command.number > last else { return false }
        last = command.number
        return true
    }
}

extension FlowModel {
    public func carryOut(_ numbered: NumberedCommand) {
        if numbered.step == step { carryOut(numbered.command) }
    }
}
