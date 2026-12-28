import Foundation

/// The files of one visit: every photo exactly as the camera gave it, the same photo in front of
/// the chosen scene, and the finished sheet.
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

    /// The folder of an earlier visit, which may be gone by now.
    public static func named(_ name: String, in root: URL = root) -> SessionFolder {
        SessionFolder(url: root.appending(path: name, directoryHint: .isDirectory))
    }

    public func savePhoto(_ file: Data, number: Int) throws {
        let isJPEG = file.starts(with: [0xFF, 0xD8])
        try save(file, as: "photo-\(number).\(isJPEG ? "jpg" : "heic")")
    }

    /// The same photo in front of a scene, as a JPEG next to the original.
    public func saveScenePhoto(_ file: Data, number: Int) throws {
        try save(file, as: "photo-\(number)-scene.jpg")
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

    // MARK: Two sheets

    private static func spare(_ name: String) -> String { "spare-\(name)" }

    /// The sheet without the photos that still have to be paid.
    public func saveSpareSheet(_ file: Data) throws {
        try save(file, as: Self.spare(Self.sheet))
    }

    public func saveSparePrinterSheet(_ file: Data) throws {
        try save(file, as: Self.spare(Self.printerSheet))
    }

    /// Nobody pays, so the spare sheet is the sheet from now on. Doing it twice changes nothing.
    public func useSpareSheet() throws {
        for name in [Self.sheet, Self.printerSheet] where has(Self.spare(name)) {
            let target = url.appending(path: name)
            try? FileManager.default.removeItem(at: target)
            try FileManager.default.moveItem(at: url.appending(path: Self.spare(name)), to: target)
        }
    }

    /// Name of the picture the printer gets.
    public var sheetForPrinter: String {
        has(Self.printerSheet) ? Self.printerSheet : Self.sheet
    }

    /// The photos as the customers saw them, in the order they were taken: in front of the scene
    /// where there is one, otherwise as the camera gave them.
    public func photos() throws -> [String] {
        var photos: [Int: String] = [:]
        for name in try FileManager.default.contentsOfDirectory(atPath: url.path) {
            guard let number = Self.number(ofPhoto: name) else { continue }
            if photos[number] == nil || name.contains("-scene.") { photos[number] = name }
        }
        return photos.sorted { $0.key < $1.key }.map(\.value)
    }

    /// Photos that cannot be used go into the folder `aside`, so the next one can have the number.
    public func setAside(photosAfter count: Int) throws {
        try setAside { $0 > count }
    }

    /// Nobody paid for these. Staff can still find them.
    public func setAside(photos: [Int]) throws {
        try setAside { photos.contains($0) }
    }

    private func setAside(where isUnwanted: (Int) -> Bool) throws {
        let aside = url.appending(path: "aside", directoryHint: .isDirectory)
        for name in try FileManager.default.contentsOfDirectory(atPath: url.path) {
            guard let number = Self.number(ofPhoto: name), isUnwanted(number) else { continue }
            try FileManager.default.createDirectory(at: aside, withIntermediateDirectories: true)
            let target = aside.appending(path: name)
            try? FileManager.default.removeItem(at: target)
            try FileManager.default.moveItem(at: url.appending(path: name), to: target)
        }
    }

    /// 12 for `photo-12.heic` and for `photo-12-scene.jpg`.
    public static func number(ofPhoto name: String) -> Int? {
        name.wholeMatch(of: /photo-(\d+)(?:-scene)?\.\w+/).flatMap { Int($0.1) }
    }

    /// Copies for the customers to download, made once and kept next to the originals.
    public func saveDigital(_ file: Data, as name: String) throws {
        try FileManager.default.createDirectory(
            at: url.appending(path: "digital", directoryHint: .isDirectory),
            withIntermediateDirectories: true)
        try save(file, as: Self.digital(name))
    }

    public static func digital(_ name: String) -> String { "digital/\(name)" }

    // MARK: The fast film

    private var film: URL { url.appending(path: "film", directoryHint: .isDirectory) }

    /// One picture of the fast film. They are numbered from 1.
    public func saveFilmPicture(_ file: Data, number: Int) throws {
        try FileManager.default.createDirectory(at: film, withIntermediateDirectories: true)
        // As many digits for every number, so the order of the names is the order of the film.
        let digits = String(number)
        let name = String(repeating: "0", count: max(6 - digits.count, 0)) + digits
        try file.write(to: film.appending(path: "\(name).jpg"), options: .atomic)
    }

    public func filmPictures() -> [URL] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: film.path)) ?? []
        return names.filter { $0.hasSuffix(".jpg") }.sorted().map { film.appending(path: $0) }
    }

    /// Where the film is written until it is finished.
    public var filmDraft: URL { film.appending(path: "draft.mp4") }

    /// The film is finished, so it goes to the other copies.
    public func keepFilm(as name: String) throws {
        try FileManager.default.createDirectory(
            at: url.appending(path: "digital", directoryHint: .isDirectory),
            withIntermediateDirectories: true)
        let target = url.appending(path: Self.digital(name))
        try? FileManager.default.removeItem(at: target)
        try FileManager.default.moveItem(at: filmDraft, to: target)
    }

    /// Hundreds of pictures nobody needs once there is a film.
    public func removeFilmPictures() {
        try? FileManager.default.removeItem(at: film)
    }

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
