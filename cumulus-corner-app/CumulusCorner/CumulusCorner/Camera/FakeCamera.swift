import CoreVideo
import Foundation

/// Plays drawn pictures: red on the left, blue on the right, with a white bar moving across.
/// The two halves make it easy to see whether a picture is flipped.
nonisolated final class FakeCamera: CameraSource {
    static let format = CameraFormat(
        width: 1280, height: 720, minFramesPerSecond: 30, maxFramesPerSecond: 30,
        pixelFormat: "BGRA", supportsCenterStage: false)

    func formats() -> [CameraFormat] { [Self.format] }

    func start() async throws -> CameraFeed {
        let (frames, continuation) = AsyncStream.makeStream(
            of: CameraFrame.self, bufferingPolicy: .bufferingNewest(1))
        let task = Task.detached {
            var index = 0
            while !Task.isCancelled {
                if let picture = Self.picture(index) {
                    continuation.yield(CameraFrame(pixelBuffer: picture, time: Double(index) / 30))
                }
                index += 1
                try? await Task.sleep(for: .seconds(1.0 / 30))
            }
        }
        continuation.onTermination = { _ in task.cancel() }
        return CameraFeed(format: Self.format, centerStageActive: false, frames: frames)
    }

    /// The pictures stop when the reader lets go of the stream.
    func stop() async {}

    static func picture(_ index: Int) -> CVPixelBuffer? {
        var created: CVPixelBuffer?
        let options = [kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary
        CVPixelBufferCreate(
            nil, format.width, format.height, kCVPixelFormatType_32BGRA, options, &created)
        guard let buffer = created else { return nil }
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        guard let base = CVPixelBufferGetBaseAddress(buffer) else { return nil }

        let red: UInt32 = 0xFFFF_0000
        let blue: UInt32 = 0xFF00_00FF
        let bar = (index * 8) % format.width
        let rowBytes = CVPixelBufferGetBytesPerRow(buffer)
        let firstRow = base.assumingMemoryBound(to: UInt32.self)
        for x in 0..<format.width {
            let isBar = x >= bar && x < bar + 16
            firstRow[x] = isBar ? 0xFFFF_FFFF : (x < format.width / 2 ? red : blue)
        }
        for y in 1..<format.height {
            memcpy(base + y * rowBytes, base, format.width * 4)
        }
        return buffer
    }
}
