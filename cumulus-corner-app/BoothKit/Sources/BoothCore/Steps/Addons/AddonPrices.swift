/// What the booth sells on top of the package. `nil` means not sold now.
public struct AddonPrices: Codable, Equatable, Sendable {
    public var extraPrintVnd: Int?
    public var maxExtraPrints: Int
    public var digitalVnd: Int?
    /// More photos, sold at the choosing step.
    public var reshoots: [Reshoot]

    public init(
        extraPrintVnd: Int?, maxExtraPrints: Int, digitalVnd: Int?, reshoots: [Reshoot] = []
    ) {
        self.extraPrintVnd = extraPrintVnd
        self.maxExtraPrints = maxExtraPrints
        self.digitalVnd = digitalVnd
        self.reshoots = reshoots
    }

    /// Used without a server. The numbers are those of `shared-contracts/data/addons.json`.
    public static let sample = AddonPrices(
        extraPrintVnd: 15_000, maxExtraPrints: 10, digitalVnd: 10_000,
        reshoots: [
            Reshoot(id: "reshoot_1", priceVnd: 15_000, shots: 1),
            Reshoot(id: "reshoot_3", priceVnd: 20_000, shots: 3),
        ])
}
