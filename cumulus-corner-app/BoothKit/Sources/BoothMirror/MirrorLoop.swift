import BoothCamera
import BoothFaces
import BoothMatte
import BoothRender
import CoreVideo
import QuartzCore

/// Camera, people, scene, screen, over and over. While the GPU draws one picture, the people in
/// the next one are already being found.
public struct MirrorLoop: Sendable {
    /// How long one picture took.
    public struct Shot: Sendable {
        /// When the camera took it, in seconds on the clock of `CACurrentMediaTime`.
        public var time: Double
        /// From that moment until it got here, in milliseconds.
        public var arrival: Double
        /// Finding the people, and their faces when skin is smoothed, in milliseconds.
        public var matte: Double
        /// Every GPU stage in milliseconds, in the order of `LiveStage`.
        public var stages: [Double]

        public init(time: Double, arrival: Double, matte: Double, stages: [Double]) {
            self.time = time
            self.arrival = arrival
            self.matte = matte
            self.stages = stages
        }
    }

    /// Faces move little from one picture to the next, and looking for them takes a third of the
    /// time a picture has. So only every second picture is searched.
    private static let facesEvery = 2

    private let matte: any Matte
    private let path: LivePath
    private let screen: LiveScreen?
    private let faces: @Sendable (CVPixelBuffer) async throws -> [LiveFace]
    private let look: @Sendable () -> LiveLook
    private let onShown: @Sendable (_ time: Double, _ moment: Double) -> Void
    private let onShot: @Sendable (Shot) -> Void

    /// `look` is read for every picture. `faces` is only asked while skin is smoothed. `onShown` gets the time of a picture and the moment it
    /// appeared; `onShot` comes when the GPU is done with one.
    public init(
        matte: any Matte, path: LivePath, screen: LiveScreen?,
        look: @escaping @Sendable () -> LiveLook = { LiveLook() },
        faces: @escaping @Sendable (CVPixelBuffer) async throws -> [LiveFace] = {
            try await FaceFinder().faces(in: $0)
        },
        onShown: @escaping @Sendable (_ time: Double, _ moment: Double) -> Void = { _, _ in },
        onShot: @escaping @Sendable (Shot) -> Void = { _ in }
    ) {
        self.matte = matte
        self.path = path
        self.screen = screen
        self.look = look
        self.faces = faces
        self.onShown = onShown
        self.onShot = onShot
    }

    /// Runs until the pictures end or the task is cancelled.
    public func run(_ frames: AsyncStream<CameraFrame>) async throws {
        var start: Double?
        var found: [LiveFace] = []
        var sinceFaces = 0
        var drawing: Task<Void, any Error>?
        do {
            for await frame in frames {
                let arrival = (CACurrentMediaTime() - frame.time) * 1000
                let began = ContinuousClock.now
                let look = look()
                let mask = try await matte.mask(of: frame.pixelBuffer)
                if look.skin == 0 {
                    (found, sinceFaces) = ([], 0)
                } else {
                    if sinceFaces == 0 { found = try await faces(frame.pixelBuffer) }
                    sinceFaces = (sinceFaces + 1) % Self.facesEvery
                }
                let milliseconds = (ContinuousClock.now - began) / .milliseconds(1)
                try await drawing?.value

                let input = LivePath.Input(picture: frame.pixelBuffer, mask: mask.pixelBuffer, faces: found)
                let time = frame.time - (start ?? frame.time)
                start = start ?? frame.time
                drawing = Task {
                    let report = try await path.draw(input, look: look, time: time, on: screen) {
                        onShown(frame.time, $0)
                    }
                    onShot(
                        Shot(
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
