/// The ticket code being typed, and what the shop says about it.
public struct TicketEntry: Codable, Equatable, Sendable {
    public enum Check: Codable, Equatable, Sendable {
        case typing
        case asking
        /// Wrong, used or expired. The server does not say which.
        case wrong
        /// Seconds until a code may be tried again.
        case locked(Int)
        /// The server could not be reached. Sending the same code again is safe.
        case noAnswer
        /// The booth is not set up for this. Only staff can help.
        case needsStaff
    }

    public static let codeLength = 6

    public private(set) var digits = ""
    public private(set) var check = Check.typing
    /// Only after the server said yes. Always `nil` while trying the app without a server.
    public private(set) var ticket: Ticket?

    public init() {}

    public var isComplete: Bool { digits.count == Self.codeLength }
    public var isLocked: Bool { if case .locked = check { true } else { false } }
    public var canSend: Bool { isComplete && check != .asking && !isLocked }

    /// After a wrong code the next digit starts a new one.
    public mutating func type(_ digit: Int) {
        guard check != .asking else { return }
        if check == .wrong { digits = "" }
        if digits.count < Self.codeLength { digits += String(digit) }
        forgetMessage()
    }

    public mutating func deleteDigit() {
        guard check != .asking else { return }
        _ = digits.popLast()
        forgetMessage()
    }

    /// Typing takes an old message away, but never the lock.
    private mutating func forgetMessage() {
        if !isLocked { check = .typing }
    }

    mutating func ask() {
        if canSend { check = .asking }
    }

    mutating func accept(_ ticket: Ticket) {
        guard check == .asking else { return }
        self.ticket = ticket
        check = .typing
    }

    /// Why the customers do not get in yet.
    public mutating func refuse(_ reason: Check) {
        guard check == .asking else { return }
        check = reason
        if isLocked { digits = "" }
    }

    /// One second of the lock went by.
    public mutating func tick() {
        guard case .locked(let seconds) = check else { return }
        check = seconds > 1 ? .locked(seconds - 1) : .typing
    }
}
