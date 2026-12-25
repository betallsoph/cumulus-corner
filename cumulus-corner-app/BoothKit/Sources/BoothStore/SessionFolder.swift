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

    /// Replaces the sheet of an earlier choice.
    public func saveSheet(_ file: Data) throws {
        try save(file, as: "sheet-1.png")
    }

    private func save(_ file: Data, as name: String) throws {
        try file.write(to: url.appending(path: name), options: .atomic)
    }
}
