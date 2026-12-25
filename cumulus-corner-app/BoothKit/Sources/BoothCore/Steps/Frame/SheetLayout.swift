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

    /// A square for the QR code, its white edge included.
    public struct CodePlace: Codable, Equatable, Sendable {
        public var x: Int
        public var y: Int
        public var size: Int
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
    /// Where the QR code to the digital photos goes, once on every strip. Files made before there
    /// was one do not have it.
    public var codes: [CodePlace]?

    /// How many different photos the customer picks.
    public var photoCount: Int { Set(boxes.map(\.photo)).count }

    /// Width divided by height of the first photo. The mirror has this shape, so customers see
    /// exactly what will be printed.
    public var photoShape: Double {
        guard let box = boxes.first, box.height > 0 else { return 4.0 / 3 }
        return Double(box.width) / Double(box.height)
    }

    /// Cut into strips after printing.
    public var isStrip: Bool { !cuts.isEmpty }

    /// 22 mm, so the code itself is never under 15 mm wide.
    static let smallestCode = 260
    /// 3 mm that a printer or a cut may take away.
    static let unsafeEdge = 35

    /// Every code is whole and alone after cutting: away from the edges, the cuts and the photos,
    /// and one on every strip.
    private var hasUsableCodes: Bool {
        guard let codes, !codes.isEmpty else { return true }
        let edges = [0] + cuts.sorted() + [width]
        let onEachStrip = zip(edges, edges.dropFirst()).map { left, right in
            codes.filter { isInside($0, from: left, to: right) }.count
        }
        return codes.allSatisfy(isClearOfPhotos)
            && onEachStrip.allSatisfy { $0 == 1 } && codes.count == onEachStrip.count
    }

    private func isInside(_ code: CodePlace, from left: Int, to right: Int) -> Bool {
        let edge = Self.unsafeEdge
        let fitsAcross = code.x >= left + edge && code.x + code.size <= right - edge
        let fitsDown = code.y >= edge && code.y + code.size <= height - edge
        return fitsAcross && fitsDown && code.size >= Self.smallestCode
    }

    private func isClearOfPhotos(_ code: CodePlace) -> Bool {
        boxes.allSatisfy { box in
            let isBeside = box.x + box.width <= code.x || code.x + code.size <= box.x
            let isAboveOrBelow = box.y + box.height <= code.y || code.y + code.size <= box.y
            return isBeside || isAboveOrBelow
        }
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
            && cuts.allSatisfy { $0 > 0 && $0 < width } && hasUsableCodes
    }
}
