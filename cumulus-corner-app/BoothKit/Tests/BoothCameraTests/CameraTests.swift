import CoreVideo
import ImageIO
import Testing
@testable import BoothCamera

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

    @Test func fakePictureHasTheTrueDirection() throws {
        let picture = try #require(FakeCamera.picture(40))
        CVPixelBufferLockBaseAddress(picture, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(picture, .readOnly) }
        let colors = try #require(CVPixelBufferGetBaseAddressOfPlane(picture, 1))
            .assumingMemoryBound(to: UInt8.self)
        // Red has a high second color number, blue a high first one.
        #expect(colors[10] == 102 && colors[11] == 240)
        #expect(colors[1270] == 240 && colors[1271] == 118)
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

    @Test func fakePhotosAreImageFiles() async throws {
        let camera = FakeCamera()
        let first = try await camera.takePhoto()
        let second = try await camera.takePhoto()
        #expect(first != second)
        let file = try #require(CGImageSourceCreateWithData(first as CFData, nil))
        let photo = try #require(CGImageSourceCreateImageAtIndex(file, 0, nil))
        #expect(photo.width == 1920 && photo.height == 1080)
    }

    @Test func aStoppedCameraTakesNoPhoto() async {
        await #expect(throws: CameraError.photoFailed) { try await RealCamera().takePhoto() }
    }

    @Test func picksTheWantedCameraThenAnIPhoneThenAnyOther() {
        let mac = CameraInfo(id: "mac", name: "MacBook Air", isPhone: false)
        let phone = CameraInfo(id: "phone", name: "iPhone", isPhone: true)
        #expect(CameraInfo.pick(from: [mac, phone], wanted: "mac") == mac)
        #expect(CameraInfo.pick(from: [mac, phone], wanted: nil) == phone)
        #expect(CameraInfo.pick(from: [mac], wanted: "phone") == mac)
        #expect(CameraInfo.pick(from: [], wanted: "phone") == nil)
    }
}
