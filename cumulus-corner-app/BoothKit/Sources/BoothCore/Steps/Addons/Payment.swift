/// How something on the price list gets paid, and how far that is. The extras have one, and so
/// have more photos.
public struct Payment: Codable, Equatable, Sendable {
    public enum Way: String, Codable, Sendable {
        case counter
        case qr
    }

    /// An order the server knows.
    public struct Bill: Codable, Equatable, Sendable {
        public var orderID: String
        public var totalVnd: Int
        public var way: Way
        /// What the bank app must show, when paid by QR.
        public var transferNote: String?
        /// The text inside the QR code to pay with, so the code can be drawn again.
        public var qrText: String?

        public init(
            orderID: String, totalVnd: Int, way: Way, transferNote: String?, qrText: String? = nil
        ) {
            self.orderID = orderID
            self.totalVnd = totalVnd
            self.way = way
            self.transferNote = transferNote
            self.qrText = qrText
        }
    }

    public enum Order: Codable, Equatable, Sendable {
        case choosing
        case asking
        case waiting(Bill)
        case paid(Bill)
        /// The server did not take the order.
        case failed
        /// Staff cancelled it, or nobody paid in time.
        case ended
    }

    public var way: Way?
    public private(set) var order = Order.choosing
    /// Every order of this visit. One the customers walked away from can still be paid.
    private var bills: [Bill] = []

    public init() {}

    public var isChoosing: Bool { [.choosing, .failed, .ended].contains(order) }

    mutating func choose(_ way: Way) {
        if isChoosing { self.way = way }
    }

    /// The customers want nothing after all.
    mutating func startOver() {
        way = nil
        order = .choosing
    }

    /// Back to choosing. The order stays unpaid at the server, where nobody has to pay it.
    public mutating func changeMind() {
        if case .waiting = order { order = .choosing }
    }

    mutating func ask() {
        if isChoosing && way != nil { order = .asking }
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
