import CoreVideo
import Testing
@testable import CumulusCorner

@MainActor
struct CameraTests {
    private func format(_ width: Int, _ height: Int, _ rate: Double) -> CameraFormat {
        CameraFormat(
            width: width, height: height, minFramesPerSecond: 1, maxFramesPerSecond: rate,
            pixelFormat: "420v", supportsCenterStage: false)
    }

    @Test func picksTheMostPixelsThatReachThirty() {
        let formats = [
            format(640, 480, 60), format(3840, 2160, 15), format(1920, 1080, 29.97),
            format(1280, 720, 60),
        ]
        #expect(CameraFormat.bestIndex(in: formats) == 2)
    }

    @Test func picksNothingWhenAllAreTooSlow() {
        #expect(CameraFormat.bestIndex(in: [format(1920, 1080, 24)]) == nil)
        #expect(CameraFormat.bestIndex(in: []) == nil)
    }

    @Test func meterCountsPicturesPerSecond() throws {
        var meter = FrameRateMeter()
        #expect(meter.framesPerSecond == nil)
        for index in 0..<120 { meter.add(Double(index) / 30) }
        #expect(abs(try #require(meter.framesPerSecond) - 30) < 0.01)
    }

    @Test func meterNoticesASlowdown() throws {
        var meter = FrameRateMeter(window: 2)
        for index in 0..<60 { meter.add(Double(index) / 30) }
        for index in 0..<40 { meter.add(2 + Double(index) / 10) }
        #expect(abs(try #require(meter.framesPerSecond) - 10) < 0.01)
    }

    @Test func meterStartsOverWhenTheCameraRestarts() {
        var meter = FrameRateMeter()
        meter.add(100)
        meter.add(101)
        meter.add(0)
        #expect(meter.framesPerSecond == nil)
    }

    @Test func fakePictureHasTheTrueDirection() throws {
        let picture = try #require(FakeCamera.picture(40))
        CVPixelBufferLockBaseAddress(picture, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(picture, .readOnly) }
        let row = try #require(CVPixelBufferGetBaseAddress(picture))
            .assumingMemoryBound(to: UInt32.self)
        #expect(row[10] == 0xFFFF_0000)
        #expect(row[1270] == 0xFF00_00FF)
    }

    @Test func fakeCameraDeliversPicturesInOrder() async throws {
        let feed = try await FakeCamera().start()
        #expect(feed.format == FakeCamera.format)
        var times: [Double] = []
        for await frame in feed.frames {
            times.append(frame.time)
            if times.count == 3 { break }
        }
        #expect(times.count == 3)
        #expect(times == times.sorted())
    }

    @Test func cameraProblemsReachTheScreen() async {
        let camera = CameraModel(source: BrokenCamera())
        await camera.run()
        #expect(camera.status == .problem(.notAllowed))
        #expect(camera.formats == [FakeCamera.format])
    }
}

private struct BrokenCamera: CameraSource {
    func formats() -> [CameraFormat] { [FakeCamera.format] }
    func start() async throws -> CameraFeed { throw CameraError.notAllowed }
    func stop() async {}
}
