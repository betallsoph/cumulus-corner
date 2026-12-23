import Observation

/// What both windows show. It only remembers what was pressed: nothing is timed, saved,
/// sent or paid.
@Observable
public final class FlowModel {
    public enum PayWay: Sendable {
        case counter
        case qr
    }

    public static let codeLength = 6
    /// Sample package "Đà Lạt Cặp Đôi".
    public static let samplePoses = 8
    public static let sampleSlots = 4
    /// `maxPerOrder` and prices in `shared-contracts/data/addons.json`.
    public static let maxExtraPrints = 10
    public static let extraPrintVnd = 15_000
    public static let digitalVnd = 10_000

    public private(set) var step = FlowStep.ticket
    public private(set) var digits = ""
    public var frameTile: Int?
    public var backgroundTile: Int?
    public private(set) var shotCount = 0
    /// Numbers of the chosen photos, in the order they were pressed.
    public private(set) var pickedPhotos: [Int] = []
    public private(set) var extraPrints = 0
    public var wantsDigital = false
    public var payWay: PayWay?
    public var allowsTv: Bool?
    public var allowsMosaic: Bool?

    public init() {}

    public var canContinue: Bool { step != .ticket || digits.count == Self.codeLength }

    public var totalVnd: Int {
        extraPrints * Self.extraPrintVnd + (wantsDigital ? Self.digitalVnd : 0)
    }

    public func goForward() {
        guard canContinue else { return }
        jump(to: step.next ?? .ticket)
    }

    public func goBack() {
        if let previous = step.previous { jump(to: previous) }
    }

    /// Reaching the ticket screen again clears everything.
    public func jump(to target: FlowStep) {
        step = target
        if target == .ticket { clear() }
    }

    public func type(_ digit: Int) {
        if digits.count < Self.codeLength { digits += String(digit) }
    }

    public func deleteDigit() {
        _ = digits.popLast()
    }

    public func shoot() {
        shotCount = min(shotCount + 1, Self.samplePoses)
    }

    public func togglePhoto(_ number: Int) {
        if let index = pickedPhotos.firstIndex(of: number) {
            pickedPhotos.remove(at: index)
        } else {
            pickedPhotos.append(number)
        }
    }

    public func changeExtraPrints(by amount: Int) {
        extraPrints = min(max(extraPrints + amount, 0), Self.maxExtraPrints)
    }

    private func clear() {
        digits = ""
        frameTile = nil
        backgroundTile = nil
        shotCount = 0
        pickedPhotos = []
        extraPrints = 0
        wantsDigital = false
        payWay = nil
        allowsTv = nil
        allowsMosaic = nil
    }
}
