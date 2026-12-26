/// What the customers want on top of the package.
public struct AddonChoice: Codable, Equatable, Sendable {
    public enum Offer: Codable, Equatable, Sendable {
        /// The price list is on its way.
        case asking
        case open(AddonPrices)
        /// Nothing can be bought in the booth right now.
        case closed
    }

    public var offer = Offer.open(.sample)
    public private(set) var extraPrints = 0
    public var wantsDigital = false
    public var payment = Payment()

    public init() {}

    public var prices: AddonPrices? { if case .open(let prices) = offer { prices } else { nil } }

    public var totalVnd: Int {
        guard let prices else { return 0 }
        return extraPrints * (prices.extraPrintVnd ?? 0) + (wantsDigital ? prices.digitalVnd ?? 0 : 0)
    }

    public var canOrder: Bool { payment.isChoosing && totalVnd > 0 && payment.way != nil }
    /// Something is chosen but not how to pay, or the order is on its way.
    public var isUnfinished: Bool {
        payment.order == .asking || (payment.isChoosing && totalVnd > 0 && payment.way == nil)
    }

    public mutating func changeExtraPrints(by amount: Int) {
        extraPrints = min(max(extraPrints + amount, 0), prices?.maxExtraPrints ?? 0)
    }

    /// The customers want nothing after all.
    public mutating func chooseNothing() {
        guard payment.isChoosing else { return }
        extraPrints = 0
        wantsDigital = false
        payment.startOver()
    }

    mutating func ask() {
        if canOrder { payment.ask() }
    }
}
