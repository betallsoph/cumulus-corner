/// The ticket code being typed.
public struct TicketEntry: Equatable, Sendable {
    public static let codeLength = 6

    public private(set) var digits = ""

    public var isComplete: Bool { digits.count == Self.codeLength }

    public mutating func type(_ digit: Int) {
        if digits.count < Self.codeLength { digits += String(digit) }
    }

    public mutating func deleteDigit() {
        _ = digits.popLast()
    }
}
