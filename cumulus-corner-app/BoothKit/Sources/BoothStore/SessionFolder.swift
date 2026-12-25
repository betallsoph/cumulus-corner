import Foundation

/// The files of one visit: every photo exactly as the camera gave it, and the finished sheet.
public struct SessionFolder: Equatable, Sendable {
    public let url: URL

    /// Where all visits are, inside the app's own space on this Mac.
    public static var root: URL {
        URL.applicationSupportDirectory.appending(path: "Sessions", directoryHint: .isDirectory)
    }

    /// Named by the time, so the newest is last in Finder. The end keeps two visits in the same
    /// second apart.
    public static func create(in root: URL = root, at time: Date = .now) throws -> SessionFolder {
        let clock = Date.VerbatimFormatStyle(
            format: """
                \(year: .defaultDigits)-\(month: .twoDigits)-\(day: .twoDigits)_\
                \(hour: .twoDigits(clock: .twentyFourHour, hourCycle: .zeroBased))-\
                \(minute: .twoDigits)-\(second: .twoDigits)
                """,
            timeZone: .current, calendar: Calendar(identifier: .gregorian))
        let name = "\(time.formatted(clock))_\(UUID().uuidString.prefix(4))"
        let url = root.appending(path: name, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        return SessionFolder(url: url)
    }

    public func savePhoto(_ file: Data, number: Int) throws {
        let isJPEG = file.starts(with: [0xFF, 0xD8])
        try save(file, as: "photo-\(number).\(isJPEG ? "jpg" : "heic")")
    }

    /// The finished sheet, as customers see it.
    public static let sheet = "sheet-1.png"
    /// The same sheet standing up, only there when the sheet itself lies on its side.
    public static let printerSheet = "sheet-1-printer.png"

    /// Replaces the sheet of an earlier choice.
    public func saveSheet(_ file: Data) throws {
        try save(file, as: Self.sheet)
    }

    public func savePrinterSheet(_ file: Data) throws {
        try save(file, as: Self.printerSheet)
    }

    /// Name of the picture the printer gets.
    public var sheetForPrinter: String {
        has(Self.printerSheet) ? Self.printerSheet : Self.sheet
    }

    /// The photos as the camera gave them, in the order they were taken.
    public func photos() throws -> [String] {
        try FileManager.default.contentsOfDirectory(atPath: url.path)
            .compactMap { name in Self.number(ofPhoto: name).map { (name, $0) } }
            .sorted { $0.1 < $1.1 }
            .map(\.0)
    }

    /// 12 for `photo-12.heic`.
    public static func number(ofPhoto name: String) -> Int? {
        guard name.hasPrefix("photo-"), let dot = name.lastIndex(of: ".") else { return nil }
        return Int(name[..<dot].dropFirst("photo-".count))
    }

    /// Copies for the customers to download, made once and kept next to the originals.
    public func saveDigital(_ file: Data, as name: String) throws {
        try FileManager.default.createDirectory(
            at: url.appending(path: "digital", directoryHint: .isDirectory),
            withIntermediateDirectories: true)
        try save(file, as: Self.digital(name))
    }

    public static func digital(_ name: String) -> String { "digital/\(name)" }

    public func has(_ name: String) -> Bool {
        FileManager.default.fileExists(atPath: url.appending(path: name).path)
    }

    public func read(_ name: String) throws -> Data {
        try Data(contentsOf: url.appending(path: name))
    }

    private func save(_ file: Data, as name: String) throws {
        try file.write(to: url.appending(path: name), options: .atomic)
    }
}
