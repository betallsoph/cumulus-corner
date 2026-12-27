import BoothCamera
import BoothRender
import CoreGraphics
import CoreVideo
import Synchronization
import Testing
@testable import BoothMirror

/// Ends a search only when the test says so.
private final class Finder: Sendable {
    struct Broken: Error {}

    private struct State {
        var searches = 0
        var answers: [Result<[LiveFace], Broken>] = []
    }

    private let state = Mutex(State())

    var searches: Int { state.withLock { $0.searches } }

    func give(_ faces: [LiveFace]) { state.withLock { $0.answers.append(.success(faces)) } }
    func fail() { state.withLock { $0.answers.append(.failure(Broken())) } }

    func find(_ picture: CVPixelBuffer) async throws -> [LiveFace] {
        state.withLock { $0.searches += 1 }
        while true {
            try Task.checkCancellation()
            let answer = state.withLock { $0.answers.isEmpty ? nil : $0.answers.removeFirst() }
            if let answer { return try answer.get() }
            try await Task.sleep(for: .milliseconds(5))
        }
    }
}

struct FaceSearchTests {
    private let face = LiveFace(box: CGRect(x: 0.4, y: 0.3, width: 0.2, height: 0.3))
    private let finder = Finder()
    private let search: FaceSearch

    init() {
        let finder = finder
        search = FaceSearch { try await finder.find($0) }
    }

    private func oneFrame() async throws -> CameraFrame {
        for await frame in try await FakeCamera().start().frames { return frame }
        throw CancellationError()
    }

    private func wait(_ isDone: () -> Bool) async throws {
        for _ in 0..<1000 {
            if isDone() { return }
            try await Task.sleep(for: .milliseconds(10))
        }
        Issue.record("waited 10 seconds for nothing")
    }

    /// Sends pictures until the faces are the wanted ones, and gives how long finding them took.
    private func wait(for faces: [LiveFace], _ frame: CameraFrame) async throws -> Double? {
        var milliseconds: Double?
        try await wait {
            let found = search.faces(for: frame)
            milliseconds = found.milliseconds
            return found.faces == faces
        }
        return milliseconds
    }

    @Test func noPictureWaitsForASearch() async throws {
        let frame = try await oneFrame()
        for _ in 0..<10 { #expect(search.faces(for: frame).faces.isEmpty) }
        try await wait { finder.searches > 0 }
        // The next one starts when this one is over, never beside it.
        #expect(finder.searches == 1)

        finder.give([face])
        #expect(try await wait(for: [face], frame) != nil)
        // The time of a search is told once, the faces stay until there are newer ones.
        let next = search.faces(for: frame)
        #expect(next.faces == [face])
        #expect(next.milliseconds == nil)
        await search.stop()
    }

    @Test func everyThirdPictureIsSearched() async throws {
        let frame = try await oneFrame()
        for _ in 0..<7 {
            _ = search.faces(for: frame)
            await search.stop()
        }
        #expect(finder.searches == 3)
    }

    @Test func aBrokenSearchStopsNothing() async throws {
        let frame = try await oneFrame()
        finder.give([face])
        _ = try await wait(for: [face], frame)
        finder.fail()
        _ = try await wait(for: [], frame)
        finder.give([face])
        _ = try await wait(for: [face], frame)
        await search.stop()
    }

    @Test func forgottenFacesAreGoneAtOnce() async throws {
        let frame = try await oneFrame()
        finder.give([face])
        _ = try await wait(for: [face], frame)
        search.forget()
        #expect(search.faces(for: frame).faces.isEmpty)
        finder.give([face])
        _ = try await wait(for: [face], frame)
        await search.stop()
    }
}
