/// More photos for money. The customers shoot at once and pay at the counter, and until then the
/// sheet is not printed. Should they not pay, another sheet is ready with only their first photos.
extension FlowModel {
    /// The offers cover the photos at the choosing step.
    public var isBuyingReshoot: Bool { choices.reshoot.isOpen }

    /// Never after the sheet was confirmed.
    public var canBuyReshoot: Bool {
        step == .select && !choices.select.isConfirmed && choices.reshoot.isForSale
    }

    public func openReshoot() {
        if canBuyReshoot { choices.reshoot.open() }
    }

    func shootMore() {
        guard isBuyingReshoot, let wanted = choices.reshoot.wanted else { return }
        choices.reshoot.buy(
            wanted, photosAfter: choices.shoot.count, picksBefore: choices.select.numbers)
        choices.shoot.add(wanted.shots)
        jump(to: .shoot)
    }

    /// What the counter still has to be paid for more photos. Nobody owes anything for photos that
    /// were never taken.
    public var owedReshoot: Reshoot? {
        guard let first = choices.reshoot.photos.first, first <= choices.shoot.count else {
            return nil
        }
        return choices.reshoot.owed
    }

    var photosTaken: [Int] { (0..<choices.shoot.count).map { $0 + 1 } }
    /// Without those that were bought.
    var photosOfThePackage: [Int] {
        photosTaken.filter { !choices.reshoot.photos.contains($0) }
    }

    /// The photos of the sheet that is printed when nobody pays for more. It has no empty place.
    public var numbersWithoutReshoot: [Int] {
        choices.select.numbersUsingOnly(
            photosOfThePackage, before: choices.reshoot.picksBefore)
    }

    // MARK: The bill at the counter

    /// More photos and the extras are one bill.
    public var billVnd: Int { (owedReshoot?.priceVnd ?? 0) + choices.addons.totalVnd }

    /// More photos alone need no press here: their order goes out when the visit ends. But an order
    /// that is at the counter already, and that they changed, has to be replaced.
    var hasToOrder: Bool {
        guard choices.addons.payment.isChoosing else { return false }
        return choices.addons.totalVnd > 0
            || (owedReshoot != nil && choices.addons.payment.isBeingChanged)
    }

    /// For the last screen. `nil` when there is nothing to pay any more.
    public var unpaidVnd: Int? {
        if case .waiting(let bill) = choices.addons.payment.order { return bill.totalVnd }
        return owedReshoot?.priceVnd
    }
}
