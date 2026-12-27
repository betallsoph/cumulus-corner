import BoothCamera
import BoothRender
import CoreVideo
import Synchronization

/// Looks for faces while the mirror goes on, so no picture waits for the faces in it. What it gives
/// is a few pictures old, and a face moves little in that time.
final class FaceSearch: Sendable {
    typealias Find = @Sendable (CVPixelBuffer) async throws -> [LiveFace]

    /// Vision does one thing at a time, so the next picture's people wait for a search that is
    /// still going on. Every third picture leaves enough time for a slow one.
    static let every = 3

    private struct State {
        var faces: [LiveFace] = []
        /// How long the last search took, until somebody read it.
        var milliseconds: Double?
        /// Since the last search began.
        var pictures = FaceSearch.every - 1
        var isSearching = false
        var hadProblem = false
        var task: Task<Void, Never>?
    }

    private let find: Find
    private let state = Mutex(State())

    init(_ find: @escaping Find) {
        self.find = find
    }

    /// The newest faces, without waiting. `milliseconds` is how long finding them took, and only
    /// there when a search has ended since the last call.
    func faces(for frame: CameraFrame) -> (faces: [LiveFace], milliseconds: Double?) {
        state.withLock { state in
            state.pictures += 1
            if !state.isSearching && state.pictures >= Self.every {
                state.pictures = 0
                state.isSearching = true
                state.task = Task { await self.search(frame) }
            }
            defer { state.milliseconds = nil }
            return (state.faces, state.milliseconds)
        }
    }

    /// Nobody wants faces now. The next picture that does is searched at once.
    func forget() {
        state.withLock { state in
            state.task?.cancel()
            state.faces = []
            state.milliseconds = nil
            state.pictures = Self.every - 1
        }
    }

    /// Comes back when the last search is over.
    func stop() async {
        let task = state.withLock { $0.task }
        task?.cancel()
        await task?.value
    }

    private func search(_ frame: CameraFrame) async {
        let began = ContinuousClock.now
        // A search that does not work must not stop the mirror. One line in the log is enough,
        // the next search is only a moment away.
        var problem: (any Error)?
        var faces: [LiveFace] = []
        do {
            faces = try await find(frame.pixelBuffer)
        } catch {
            problem = error
        }
        let milliseconds = (ContinuousClock.now - began) / .milliseconds(1)
        let isWanted = !Task.isCancelled
        let isNewProblem = state.withLock { state in
            state.isSearching = false
            guard isWanted else { return false }
            state.faces = faces
            state.milliseconds = milliseconds
            defer { state.hadProblem = state.hadProblem || problem != nil }
            return problem != nil && !state.hadProblem
        }
        if isNewProblem, let problem {
            log.error("no smooth skin in the mirror: \(String(describing: problem), privacy: .public)")
        }
    }
}
