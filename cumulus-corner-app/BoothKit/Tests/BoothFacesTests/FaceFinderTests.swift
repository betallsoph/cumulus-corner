import CoreGraphics
import CoreVideo
import Testing
@testable import BoothFaces

struct FaceFinderTests {
    @Test func aBoxHoldsAllPointsAndALittleMore() throws {
        let box = try #require(
            FaceFinder.around([
                CGPoint(x: 0.4, y: 0.5), CGPoint(x: 0.6, y: 0.52), CGPoint(x: 0.5, y: 0.48),
            ]))
        #expect(abs(box.minX - 0.37) < 1e-9 && abs(box.maxX - 0.63) < 1e-9)
        #expect(abs(box.minY - 0.45) < 1e-9 && abs(box.maxY - 0.55) < 1e-9)
        #expect(FaceFinder.around([]) == nil)
    }

    @Test func afterPreparingASearchIsQuick() async throws {
        try await FaceFinder().prepare()
        let start = ContinuousClock.now
        try await FaceFinder().prepare()
        #expect(ContinuousClock.now - start < .seconds(1))
    }

    @Test func nobodyInAnEmptyPicture() async throws {
        var created: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, 640, 360, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            [kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary, &created)
        let picture = try #require(created)
        CVPixelBufferLockBaseAddress(picture, [])
        for plane in 0..<2 {
            memset(
                CVPixelBufferGetBaseAddressOfPlane(picture, plane), 128,
                CVPixelBufferGetBytesPerRowOfPlane(picture, plane)
                    * CVPixelBufferGetHeightOfPlane(picture, plane))
        }
        CVPixelBufferUnlockBaseAddress(picture, [])
        #expect(try await FaceFinder().faces(in: picture).isEmpty)
    }
}
