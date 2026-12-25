public struct PhotoPicks: Equatable, Sendable {
    /// Numbers of the chosen photos, in the order they were pressed.
    public private(set) var numbers: [Int] = []

    /// Pressing a chosen photo again takes it back. Nothing happens when every place is taken.
    public mutating func toggle(_ number: Int, limit: Int) {
        if let index = numbers.firstIndex(of: number) {
            numbers.remove(at: index)
        } else if numbers.count < limit {
            numbers.append(number)
        }
    }

    /// Another frame may have fewer places.
    public mutating func keepFirst(_ limit: Int) {
        numbers = Array(numbers.prefix(limit))
    }
}
