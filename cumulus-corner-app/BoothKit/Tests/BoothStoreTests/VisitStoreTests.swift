import Foundation
import Testing
@testable import BoothStore

struct VisitStoreTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)

    private func visit(_ text: String, folder: String? = nil) -> KeptVisit {
        KeptVisit(
            savedAt: Date(timeIntervalSince1970: 1_800_000_000), folder: folder, format: 1,
            state: Data(text.utf8))
    }

    private func open() async throws -> VisitStore {
        try #require(await VisitStore.open(in: folder))
    }

    @Test func theLastStateIsThereAfterARestart() async throws {
        defer { VisitStore.remove(folder) }
        let first = try await open()
        #expect(try await first.find() == nil)
        try await first.keep(visit("frame"))
        try await first.keep(visit("shoot", folder: "2026-12-26"))

        let second = try await open()
        #expect(try await second.find() == visit("shoot", folder: "2026-12-26"))
        try await second.forget()
        try await second.forget()
        #expect(try await second.find() == nil)

        let third = try await open()
        #expect(try await third.find() == nil)
    }

    @Test func aBrokenStoreIsReplaced() async throws {
        defer { VisitStore.remove(folder) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try Data(repeating: 7, count: 5000).write(to: folder.appending(path: "visit.store"))
        let store = try await open()
        #expect(try await store.find() == nil)
        try await store.keep(visit("frame"))
        #expect(try await store.find() == visit("frame"))
    }

    /// Otherwise a visit that brings the app down would keep the booth closed.
    @Test func aVisitIsGivenUpAfterTooManyStarts() async throws {
        defer { VisitStore.remove(folder) }
        try await open().keep(visit("shoot"))
        for _ in 1...VisitStore.mostStarts {
            #expect(try await open().find() != nil)
        }
        #expect(try await open().find() == nil)
        let store = try await open()
        try await store.keep(visit("frame"))
        #expect(try await store.find() == visit("frame"), "the next visit counts anew")
    }
}
