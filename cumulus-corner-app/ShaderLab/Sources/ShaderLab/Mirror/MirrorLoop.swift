import BoothCamera
import BoothMatte
import BoothRender
import Foundation
import QuartzCore

/// Camera, people, scene, screen, over and over. While the GPU draws one picture, the people in
/// the next one are already being found.
nonisolated struct MirrorLoop: Sendable {
    let matte: any Matte
    let path: LivePath
    let screen: LiveScreen?
    let recorder: Recorder
    let look: @Sendable () -> LiveLook

    /// Runs until the pictures end or the task is cancelled.
    @concurrent
    func run(_ frames: AsyncStream<CameraFrame>) async throws {
        var start: Double?
        var drawing: Task<Void, any Error>?
        do {
            for await frame in frames {
                let arrival = (CACurrentMediaTime() - frame.time) * 1000
                let began = ContinuousClock.now
                let mask = try await matte.mask(of: frame.pixelBuffer)
                let milliseconds = (ContinuousClock.now - began) / .milliseconds(1)
                try await drawing?.value

                let input = LivePath.Input(picture: frame.pixelBuffer, mask: mask.pixelBuffer)
                let time = frame.time - (start ?? frame.time)
                start = start ?? frame.time
                drawing = Task {
                    let report = try await path.draw(input, look: look(), time: time, on: screen) {
                        recorder.wasShown(frame.time, at: $0)
                    }
                    recorder.add(
                        Recording.Shot(
                            time: frame.time, arrival: arrival, matte: milliseconds,
                            stages: report.stages))
                }
            }
        } catch {
            // The path is free for the next loop only when its last picture is done.
            _ = await drawing?.result
            throw error
        }
        try await drawing?.value
    }
}
