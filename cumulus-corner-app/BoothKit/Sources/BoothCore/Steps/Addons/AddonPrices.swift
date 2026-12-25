/// What the booth sells at the end of a visit. `nil` means not sold now.
public struct AddonPrices: Equatable, Sendable {
    public var extraPrintVnd: Int?
    public var maxExtraPrints: Int
    public var digitalVnd: Int?

    public init(extraPrintVnd: Int?, maxExtraPrints: Int, digitalVnd: Int?) {
        self.extraPrintVnd = extraPrintVnd
        self.maxExtraPrints = maxExtraPrints
        self.digitalVnd = digitalVnd
    }

    /// Used without a server. The numbers are those of `shared-contracts/data/addons.json`.
    public static let sample = AddonPrices(
        extraPrintVnd: 15_000, maxExtraPrints: 10, digitalVnd: 10_000)
}
