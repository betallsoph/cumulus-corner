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

/// More photos, bought while choosing and before anything is printed. Once per visit.
public struct ReshootChoice: Codable, Equatable, Sendable {
    /// Empty until the prices are there, and when the shop cannot sell any.
    public var offers = AddonPrices.sample.reshoots
    public var wanted: Reshoot?
    public var payment = Payment()
    /// The customers look at the offers instead of at their photos.
    public private(set) var isOpen = false
    public private(set) var isBought = false

    public init() {}

    public var isForSale: Bool { !offers.isEmpty && !isBought }
    public var canOrder: Bool { payment.isChoosing && wanted != nil && payment.way != nil }

    mutating func open() {
        if isForSale { isOpen = true }
    }

    /// An order that was placed stays: opened again, it can still be paid.
    mutating func close() {
        isOpen = false
    }

    mutating func ask() {
        if canOrder { payment.ask() }
    }

    mutating func markBought() {
        isBought = true
    }
}
