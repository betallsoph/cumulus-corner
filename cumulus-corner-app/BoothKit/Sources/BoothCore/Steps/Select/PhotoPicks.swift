public struct PhotoPicks: Codable, Equatable, Sendable {
    /// Numbers of the chosen photos, in the order they were pressed.
    public private(set) var numbers: [Int] = []
    /// The sheet is on its way to the printer, so the choice stays as it is.
    public private(set) var isConfirmed = false
    /// The confirmed sheet could not be saved. The customers can press again.
    public private(set) var hasFailed = false

    /// Pressing a chosen photo again takes it back. Nothing happens when every place is taken.
    public mutating func toggle(_ number: Int, limit: Int) {
        guard !isConfirmed else { return }
        if let index = numbers.firstIndex(of: number) {
            numbers.remove(at: index)
        } else if numbers.count < limit {
            numbers.append(number)
        }
    }

    /// The machine fills what is still empty with the photos nobody chose, first the first ones.
    mutating func fill(from count: Int, limit: Int) {
        let unused = (0..<count).map { $0 + 1 }.filter { !numbers.contains($0) }
        numbers += unused.prefix(max(limit - numbers.count, 0))
    }

    /// Nobody comes back to take the photos that are missing, so the ones that are there come
    /// again until the sheet is full.
    mutating func fillAndRepeat(from count: Int, limit: Int) {
        fill(from: count, limit: limit)
        while count > 0 && numbers.count < limit { numbers.append(numbers.count % count + 1) }
    }

    /// Photos that are gone cannot be chosen.
    mutating func drop(after count: Int) {
        numbers.removeAll { $0 > count }
    }

    /// Another frame may have fewer places.
    public mutating func keepFirst(_ limit: Int) {
        numbers = Array(numbers.prefix(limit))
    }

    mutating func confirm() {
        isConfirmed = true
        hasFailed = false
    }

    mutating func fail() {
        isConfirmed = false
        hasFailed = true
    }
}
