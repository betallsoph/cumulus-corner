import Foundation
import SwiftData

/// Where the running visit stands, for after the app or the Mac went down. The photos and the
/// sheet are files in its `SessionFolder`.
public struct KeptVisit: Equatable, Sendable {
    public var savedAt: Date
    /// Name of the visit's folder. `nil` before the first photo.
    public var folder: String?
    /// What `state` looks like inside. Only the writer of `state` knows.
    public var format: Int
    public var state: Data

    public init(savedAt: Date, folder: String?, format: Int, state: Data) {
        self.savedAt = savedAt
        self.folder = folder
        self.format = format
        self.state = state
    }
}

/// The columns stay the same while the state inside changes, so an older version of the app can
/// still open the store after an update was taken back.
enum VisitSchemaV1: VersionedSchema {
    static let versionIdentifier = Schema.Version(1, 0, 0)
    static var models: [any PersistentModel.Type] { [RunningVisit.self] }

    @Model
    final class RunningVisit {
        var savedAt: Date
        var folder: String?
        var format: Int
        var state: Data
        /// How often the app started and found this visit.
        var starts = 0

        init(_ visit: KeptVisit) {
            savedAt = visit.savedAt
            folder = visit.folder
            format = visit.format
            state = visit.state
        }
    }
}

/// Keeps one visit, the one that is going on, in a SwiftData store of its own.
@ModelActor
public actor VisitStore {
    /// The folder holds nothing but this store.
    public static var folder: URL {
        URL.applicationSupportDirectory.appending(path: "Visit", directoryHint: .isDirectory)
    }

    /// A visit that is there again after this many starts may be what brings the app down.
    static let mostStarts = 5

    /// A store that does not open is thrown away: a booth that works matters more than one visit.
    /// `nil` when a new one does not open either, for example on a full disk.
    @concurrent
    public static func open(in folder: URL = VisitStore.folder) async -> VisitStore? {
        if let store = try? make(in: folder) { return store }
        remove(folder)
        return try? make(in: folder)
    }

    /// Forgets the visit without looking at it.
    public static func remove(_ folder: URL = VisitStore.folder) {
        try? FileManager.default.removeItem(at: folder)
    }

    private static func make(in folder: URL) throws -> VisitStore {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let schema = Schema(versionedSchema: VisitSchemaV1.self)
        let place = ModelConfiguration(
            schema: schema, url: folder.appending(path: "visit.store"), cloudKitDatabase: .none)
        return VisitStore(modelContainer: try ModelContainer(for: schema, configurations: [place]))
    }

    private func onlyRow() throws -> VisitSchemaV1.RunningVisit? {
        try modelContext.fetch(FetchDescriptor<VisitSchemaV1.RunningVisit>()).first
    }

    /// Takes the place of what was kept before.
    public func keep(_ visit: KeptVisit) throws {
        if let row = try onlyRow() {
            row.savedAt = visit.savedAt
            row.folder = visit.folder
            row.format = visit.format
            row.state = visit.state
        } else {
            modelContext.insert(VisitSchemaV1.RunningVisit(visit))
        }
        try modelContext.save()
    }

    public func forget() throws {
        guard let row = try onlyRow() else { return }
        modelContext.delete(row)
        try modelContext.save()
    }

    /// The visit that was going on when the app went down. Ask once per start of the app.
    public func find() throws -> KeptVisit? {
        guard let row = try onlyRow() else { return nil }
        row.starts += 1
        try modelContext.save()
        guard row.starts <= Self.mostStarts else {
            try forget()
            return nil
        }
        return KeptVisit(
            savedAt: row.savedAt, folder: row.folder, format: row.format, state: row.state)
    }
}
