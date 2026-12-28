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
    mutating func fill(from photos: [Int], limit: Int) {
        let unused = photos.filter { !numbers.contains($0) }
        numbers += unused.prefix(max(limit - numbers.count, 0))
    }

    /// Nobody comes back to take the photos that are missing, so the ones that are there come
    /// again until the sheet is full.
    mutating func fillAndRepeat(from photos: [Int], limit: Int) {
        fill(from: photos, limit: limit)
        while !photos.isEmpty && numbers.count < limit {
            numbers.append(photos[numbers.count % photos.count])
        }
    }

    /// Photos that are gone cannot be chosen.
    mutating func keepOnly(_ photos: [Int]) {
        numbers.removeAll { !photos.contains($0) }
    }

    /// The same sheet from only these photos, and never with an empty place. What is on it already
    /// stays where it is. The other places get what was there `before`, then what nobody chose,
    /// and in the end some photos twice.
    func numbersUsingOnly(_ photos: [Int], before: [Int]) -> [Int] {
        guard !photos.isEmpty else { return [] }
        let old = before.filter { photos.contains($0) }
        var spare = (old + photos.filter { !old.contains($0) }).filter { !numbers.contains($0) }
        var repeated = 0
        return numbers.map { number in
            if photos.contains(number) { return number }
            if !spare.isEmpty { return spare.removeFirst() }
            defer { repeated += 1 }
            return photos[repeated % photos.count]
        }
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
