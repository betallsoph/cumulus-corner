/// Which booth this machine is. The name is what customers and staff read on screen.
public struct BoothIdentity: Codable, Equatable, Sendable {
    public var number: Int

    public init(number: Int) {
        self.number = number
    }

    public func name(in language: Language) -> String {
        switch language {
        case .vi: "Buồng \(number)"
        case .en: "Booth \(number)"
        }
    }
}

public enum Language: String, Codable, Equatable, Sendable, CaseIterable {
    case vi
    case en
}
