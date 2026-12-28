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

/// More photos, taken at once and paid at the counter afterwards. Once per visit, and before the
/// sheet is confirmed.
public struct ReshootChoice: Codable, Equatable, Sendable {
    /// Empty until the prices are there, and when the shop cannot sell any.
    public var offers = AddonPrices.sample.reshoots
    public var wanted: Reshoot?
    /// The customers look at the offers instead of at their photos.
    public private(set) var isOpen = false

    private var bought: Reshoot?
    /// `nil` until the counter has the money or cancelled the order.
    private var isPaid: Bool?
    /// Numbers of the photos that were bought, taken or not.
    public private(set) var photos: [Int] = []
    /// What was on the sheet before.
    private(set) var picksBefore: [Int] = []

    public init() {}

    public var isForSale: Bool { !offers.isEmpty && bought == nil }
    /// The counter has not seen any money for it yet.
    public var owed: Reshoot? { isPaid == nil ? bought : nil }
    public var paid: Reshoot? { isPaid == true ? bought : nil }

    mutating func open() {
        if isForSale { isOpen = true }
    }

    mutating func close() {
        isOpen = false
    }

    mutating func buy(_ reshoot: Reshoot, photosAfter count: Int, picksBefore: [Int]) {
        bought = reshoot
        photos = (0..<reshoot.shots).map { count + 1 + $0 }
        self.picksBefore = picksBefore
    }

    /// The customers left before they chose with the new photos, so nobody has to pay.
    mutating func forget() {
        bought = nil
        photos = []
    }

    public mutating func settle(isPaid: Bool) {
        if owed != nil { self.isPaid = isPaid }
    }
}
