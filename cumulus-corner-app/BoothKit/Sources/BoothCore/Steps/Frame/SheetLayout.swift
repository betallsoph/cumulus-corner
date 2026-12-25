/// Where the photos go on one 4x6 inch sheet. Read from a file, so a new frame needs no code.
/// Everything is in pixels at 300 per inch, counted from the top left corner.
public struct SheetLayout: Codable, Equatable, Identifiable, Sendable {
    public struct Name: Codable, Equatable, Sendable {
        public var vi: String
        public var en: String
    }

    public struct Box: Codable, Equatable, Sendable {
        /// Which of the chosen photos goes here, from 0. A sheet with two strips uses each twice.
        public var photo: Int
        public var x: Int
        public var y: Int
        public var width: Int
        public var height: Int
    }

    /// The file format this app reads.
    public static let format = 1

    public var format: Int
    /// Saved with every visit, so it never changes.
    public var id: String
    public var version: Int
    public var name: Name
    public var width: Int
    public var height: Int
    public var boxes: [Box]
    /// Where staff cut the sheet, counted from the left edge.
    public var cuts: [Int]

    /// How many different photos the customer picks.
    public var photoCount: Int { Set(boxes.map(\.photo)).count }

    /// Width divided by height of the first photo. The mirror has this shape, so customers see
    /// exactly what will be printed.
    public var photoShape: Double {
        guard let box = boxes.first, box.height > 0 else { return 4.0 / 3 }
        return Double(box.width) / Double(box.height)
    }

    /// A 4x6 sheet, every photo inside it, and photo numbers without a gap.
    public var isUsable: Bool {
        let isSheet = [width, height].sorted() == [1200, 1800]
        let numbers = Set(boxes.map(\.photo))
        let fits = boxes.allSatisfy {
            $0.width > 0 && $0.height > 0 && $0.x >= 0 && $0.y >= 0
                && $0.x + $0.width <= width && $0.y + $0.height <= height
        }
        return isSheet && fits && !boxes.isEmpty && numbers == Set(0..<numbers.count)
            && cuts.allSatisfy { $0 > 0 && $0 < width }
    }
}
