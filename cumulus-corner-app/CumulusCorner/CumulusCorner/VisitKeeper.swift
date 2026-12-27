import BoothCore
import BoothStore
import Foundation
import os

/// Keeps the running visit on disk, and finds it again after the app or the Mac went down.
/// Whether it goes on is decided in `BoothCore`.
final class VisitKeeper {
    private let flow: FlowModel
    /// Where the photos of all visits are.
    private let root: URL
    private let storeFolder: URL
    /// `nil` until the app has looked for an interrupted visit, so nothing is lost before that.
    private var store: VisitStore?
    /// What the store holds now.
    private var kept: SavedVisit?
    private var isKeeping = false
    private var savedAt: Date?
    /// The photos of the visit the customers are asked about. `nil` when there were none yet.
    private(set) var interruptedFolder: SessionFolder?
    private let log = Logger(subsystem: "com.theCumulusBrand.CumulusCorner", category: "visit")

    init(
        flow: FlowModel, root: URL = SessionFolder.root, storeFolder: URL = VisitStore.folder
    ) {
        self.flow = flow
        self.root = root
        self.storeFolder = storeFolder
    }

    /// Once, when the app starts.
    func findInterruptedVisit() async {
        // With settings that cannot be used nobody gets in. The visit waits for better ones.
        guard self.store == nil, flow.mode != .brokenSettings else { return }
        guard let store = await VisitStore.open(in: storeFolder) else {
            return log.error("no place to keep the running visit")
        }
        do {
            if let found = try await store.find(), !ask(about: found) { try await store.forget() }
        } catch {
            log.error("no look at the last visit: \(Self.words(error), privacy: .public)")
        }
        self.store = store
        finishWhenTooLate()
    }

    private func ask(about found: KeptVisit) -> Bool {
        guard found.format == SavedVisit.format,
            let visit = try? JSONDecoder().decode(SavedVisit.self, from: found.state)
        else { return false }
        let folder = found.folder.map { SessionFolder.named($0, in: root) }
        if let folder, let away = folder.away {
            // The app went down just as the customers left for the counter, or just as they came
            // back. The newer of the two is right.
            guard found.savedAt > away.leftAt else { return false }
            folder.endAway()
        }
        let photoCount = (try? folder?.photos().count) ?? 0
        guard flow.ask(about: visit, photoCount: photoCount) else { return false }
        log.notice("a visit was interrupted after \(photoCount) photos")
        interruptedFolder = folder
        savedAt = found.savedAt
        kept = visit
        return true
    }

    /// Nobody answered, now or while the Mac was off.
    func finishWhenTooLate(at time: Date = .now) {
        guard flow.interrupted != nil, let savedAt else { return }
        if time.timeIntervalSince(savedAt) > Double(InterruptedVisit.longestAway) {
            flow.finishInterrupted()
        }
    }

    /// Writes one state after the other. When several come in at once only the last one counts.
    func keep(folder: () -> SessionFolder?) async {
        guard !isKeeping else { return }
        isKeeping = true
        defer { isKeeping = false }
        while let store, flow.interrupted == nil, flow.savedVisit != kept {
            let visit = flow.savedVisit
            do {
                if let visit {
                    try await store.keep(
                        KeptVisit(
                            savedAt: .now, folder: folder()?.url.lastPathComponent,
                            format: SavedVisit.format, state: JSONEncoder().encode(visit)))
                } else {
                    try await store.forget()
                }
            } catch {
                // The next second brings the next try.
                log.error("the visit is not on disk: \(Self.words(error), privacy: .public)")
            }
            kept = visit
        }
    }

    /// The system's errors may hold a path, so only their kind is written down.
    private static func words(_ error: any Error) -> String { String(describing: type(of: error)) }
}
