/// What the customers want on top of the package, and how far the payment is.
public struct AddonChoice: Equatable, Sendable {
    public enum PayWay: Sendable {
        case counter
        case qr
    }

    public enum Offer: Equatable, Sendable {
        /// The price list is on its way.
        case asking
        case open(AddonPrices)
        /// Nothing can be bought in the booth right now.
        case closed
    }

    /// An order the server knows.
    public struct Bill: Equatable, Sendable {
        public var orderID: String
        public var totalVnd: Int
        public var payWay: PayWay
        /// What the bank app must show, when paid by QR.
        public var transferNote: String?

        public init(orderID: String, totalVnd: Int, payWay: PayWay, transferNote: String?) {
            self.orderID = orderID
            self.totalVnd = totalVnd
            self.payWay = payWay
            self.transferNote = transferNote
        }
    }

    public enum Order: Equatable, Sendable {
        case choosing
        case asking
        case waiting(Bill)
        case paid(Bill)
        /// The server did not take the order.
        case failed
        /// Staff cancelled it, or nobody paid in time.
        case ended
    }

    public var offer = Offer.open(.sample)
    public private(set) var extraPrints = 0
    public var wantsDigital = false
    public var payWay: PayWay?
    public private(set) var order = Order.choosing
    /// Every order of this visit. One the customers walked away from can still be paid.
    private var bills: [Bill] = []

    public init() {}

    public var prices: AddonPrices? { if case .open(let prices) = offer { prices } else { nil } }

    public var totalVnd: Int {
        guard let prices else { return 0 }
        return extraPrints * (prices.extraPrintVnd ?? 0) + (wantsDigital ? prices.digitalVnd ?? 0 : 0)
    }

    public var isChoosing: Bool { [.choosing, .failed, .ended].contains(order) }
    public var canOrder: Bool { isChoosing && totalVnd > 0 && payWay != nil }
    /// Something is chosen but not how to pay, or the order is on its way.
    public var isUnfinished: Bool {
        order == .asking || (isChoosing && totalVnd > 0 && payWay == nil)
    }

    public mutating func changeExtraPrints(by amount: Int) {
        extraPrints = min(max(extraPrints + amount, 0), prices?.maxExtraPrints ?? 0)
    }

    /// The customers want nothing after all.
    public mutating func chooseNothing() {
        guard isChoosing else { return }
        extraPrints = 0
        wantsDigital = false
        payWay = nil
        order = .choosing
    }

    /// Back to choosing. The order stays unpaid at the server, where nobody has to pay it.
    public mutating func changeMind() {
        if case .waiting = order { order = .choosing }
    }

    mutating func ask() {
        if canOrder { order = .asking }
    }

    public mutating func fail() {
        if order == .asking { order = .failed }
    }

    public mutating func wait(for bill: Bill) {
        bills.append(bill)
        if order == .asking { order = .waiting(bill) }
    }

    /// Money came in, maybe for an order the customers had walked away from.
    public mutating func markPaid(_ orderID: String) {
        if let bill = bills.first(where: { $0.orderID == orderID }) { order = .paid(bill) }
    }

    public mutating func markEnded(_ orderID: String) {
        if case .waiting(let bill) = order, bill.orderID == orderID { order = .ended }
    }
}
