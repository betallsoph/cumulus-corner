import BoothStore
import Foundation
import Testing

struct AwayVisitTests {
    private func inFolder(_ work: (URL) throws -> Void) throws {
        let root = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        try work(root)
    }

    private func visit(_ session: String) -> AwayVisit {
        AwayVisit(
            sessionID: session, leftAt: Date(timeIntervalSince1970: 1_800_000_000), format: 1,
            state: Data(session.utf8))
    }

    @Test func severalCanWaitAndEachIsFoundByItsSession() throws {
        try inFolder { root in
            let folders = try (0..<3).map { _ in try SessionFolder.create(in: root) }
            try folders[0].keepAway(visit("ses_1"))
            try folders[1].keepAway(visit("ses_2"))
            #expect(SessionFolder.away("ses_2", in: root) == folders[1])
            #expect(folders[1].away == visit("ses_2") && folders[2].away == nil)
            #expect(SessionFolder.away("ses_3", in: root) == nil)

            folders[1].endAway()
            folders[1].endAway()
            #expect(SessionFolder.away("ses_2", in: root) == nil)
            #expect(SessionFolder.away("ses_1", in: root) == folders[0])
        }
    }

    @Test func aBrokenFileIsNobody() throws {
        try inFolder { root in
            let folder = try SessionFolder.create(in: root)
            try Data("{".utf8).write(to: folder.url.appending(path: "away.json"))
            #expect(folder.away == nil && SessionFolder.away("ses_1", in: root) == nil)
        }
    }
}
