public struct ShotCounter: Equatable, Sendable {
    /// Sample package "Đà Lạt Cặp Đôi".
    public static let samplePoses = 8

    public private(set) var count = 0

    public mutating func shoot() {
        count = min(count + 1, Self.samplePoses)
    }
}
