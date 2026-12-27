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
        /// These three are for customers who left to pay for more photos. The counter does not have
        /// the money yet.
        case reshootNotPaid
        /// Their photos are on another booth.
        case otherBooth
        /// They were away too long, or nobody knows where their photos are.
        case visitGone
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

    /// A whole code, typed on the iPad. False when it cannot be sent now.
    mutating func fill(_ code: String) -> Bool {
        let isCode = code.utf8.count == Self.codeLength && code.utf8.allSatisfy { 48...57 ~= $0 }
        guard isCode, check != .asking, !isLocked else { return false }
        digits = code
        check = .typing
        return true
    }

    /// On the iPad: what the Mac says now, without losing the digits typed since the last time.
    func following(_ now: TicketEntry, after before: TicketEntry?) -> TicketEntry {
        guard now != before else { return self }
        var entry = now
        // The lock counts down while the next code is typed.
        if before?.isLocked == true && now.digits.isEmpty { entry.digits = digits }
        return entry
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
        // Nor does the next one in the booth see the code of customers who have to leave again.
        if isLocked || [.reshootNotPaid, .otherBooth, .visitGone].contains(reason) { digits = "" }
    }

    /// One second of the lock went by.
    public mutating func tick() {
        guard case .locked(let seconds) = check else { return }
        check = seconds > 1 ? .locked(seconds - 1) : .typing
    }
}
