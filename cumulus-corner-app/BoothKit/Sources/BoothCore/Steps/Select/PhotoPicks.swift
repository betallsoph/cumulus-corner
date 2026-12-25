public struct PhotoPicks: Equatable, Sendable {
    /// Numbers of the chosen photos, in the order they were pressed.
    public private(set) var numbers: [Int] = []

    public mutating func toggle(_ number: Int) {
        if let index = numbers.firstIndex(of: number) {
            numbers.remove(at: index)
        } else {
            numbers.append(number)
        }
    }
}
