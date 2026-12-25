public struct AddonChoice: Equatable, Sendable {
    public enum PayWay: Sendable {
        case counter
        case qr
    }

    /// `maxPerOrder` and prices in `shared-contracts/data/addons.json`.
    public static let maxExtraPrints = 10
    public static let extraPrintVnd = 15_000
    public static let digitalVnd = 10_000

    public private(set) var extraPrints = 0
    public var wantsDigital = false
    public var payWay: PayWay?

    public var totalVnd: Int {
        extraPrints * Self.extraPrintVnd + (wantsDigital ? Self.digitalVnd : 0)
    }

    public mutating func changeExtraPrints(by amount: Int) {
        extraPrints = min(max(extraPrints + amount, 0), Self.maxExtraPrints)
    }
}
