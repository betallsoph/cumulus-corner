import CoreVideo
import Foundation
import Testing
@testable import BoothPoses

struct PoseFinderTests {
    /// Vision starts at the bottom left and squeezes wide pictures.
    @Test func placesAreTrue() {
        #expect(PoseFinder.place(x: 0, y: 1, shape: 1.5) == [0, 0])
        #expect(PoseFinder.place(x: 1, y: 0, shape: 1.5) == [1.5, 1])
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
        #expect(try await PoseFinder().bodies(in: picture).isEmpty)
    }
}
