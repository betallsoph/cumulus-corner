/// A few more photos for one price, as the price list has it.
public struct Reshoot: Codable, Equatable, Identifiable, Sendable {
    /// The name on the price list, which the order needs.
    public var id: String
    public var priceVnd: Int
    public var shots: Int

    public init(id: String, priceVnd: Int, shots: Int) {
        self.id = id
        self.priceVnd = priceVnd
        self.shots = shots
    }
}

/// More photos, bought while choosing and before anything is printed. Once per visit. The customers
/// pay at the counter and come back, see `AwayNotice`.
public struct ReshootChoice: Codable, Equatable, Sendable {
    public enum Order: String, Codable, Sendable {
        case choosing
        /// On its way to the server.
        case asking
        /// The server did not take it.
        case failed
    }

    /// Empty until the prices are there, and when the shop cannot sell any.
    public var offers = AddonPrices.sample.reshoots
    public var wanted: Reshoot?
    public private(set) var order = Order.choosing
    /// The customers look at the offers instead of at their photos.
    public private(set) var isOpen = false
    public private(set) var isBought = false

    public init() {}

    public var isForSale: Bool { !offers.isEmpty && !isBought }
    public var canOrder: Bool { order != .asking && wanted != nil }

    mutating func open() {
        if isForSale { isOpen = true }
    }

    mutating func close() {
        isOpen = false
        order = .choosing
    }

    mutating func ask() {
        if canOrder { order = .asking }
    }

    public mutating func fail() {
        if order == .asking { order = .failed }
    }

    mutating func markBought() {
        isBought = true
    }
}
