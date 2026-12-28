/// How far the order of the customers is. The booth only takes it: they pay at the counter, in cash
/// or by scanning a code there.
public struct Payment: Codable, Equatable, Sendable {
    /// An order the server knows.
    public struct Bill: Codable, Equatable, Sendable {
        public var orderID: String
        public var totalVnd: Int

        public init(orderID: String, totalVnd: Int) {
            self.orderID = orderID
            self.totalVnd = totalVnd
        }
    }

    public enum Order: Codable, Equatable, Sendable {
        case choosing
        case asking
        case waiting(Bill)
        case paid(Bill)
        /// The server did not take the order.
        case failed
        /// Staff cancelled it.
        case ended
    }

    public private(set) var order = Order.choosing
    /// Every order of this visit. One the customers walked away from can still be paid.
    private var bills: [Bill] = []

    public init() {}

    /// What the counter asks for, or already has.
    public var bill: Bill? {
        switch order {
        case .waiting(let bill), .paid(let bill): bill
        case .choosing, .asking, .failed, .ended: nil
        }
    }
    public var isPaid: Bool { if case .paid = order { true } else { false } }
    /// They changed their mind, but the counter still has what they ordered before.
    var isBeingChanged: Bool { order == .choosing && !bills.isEmpty }
    public var isChoosing: Bool { [.choosing, .failed, .ended].contains(order) }

    /// The customers want nothing after all.
    mutating func startOver() {
        order = .choosing
    }

    /// Back to choosing. The order stays at the counter until another one replaces it there, and
    /// nobody has to pay it.
    public mutating func changeMind() {
        if case .waiting = order { order = .choosing }
    }

    mutating func ask() {
        if isChoosing { order = .asking }
    }

    public mutating func fail() {
        if order == .asking { order = .failed }
    }

    public mutating func wait(for bill: Bill) {
        bills.append(bill)
        if order == .asking { order = .waiting(bill) }
    }

    /// Money came in, maybe for an order the customers had walked away from. False when the order
    /// belongs to another visit.
    @discardableResult
    public mutating func markPaid(_ orderID: String) -> Bool {
        guard let bill = bills.first(where: { $0.orderID == orderID }) else { return false }
        order = .paid(bill)
        return true
    }

    public mutating func markEnded(_ orderID: String) {
        if case .waiting(let bill) = order, bill.orderID == orderID { order = .ended }
    }
}
