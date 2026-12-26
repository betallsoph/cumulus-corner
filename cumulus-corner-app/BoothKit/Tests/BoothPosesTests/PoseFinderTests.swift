import CoreML
import CoreVideo
import Foundation
import Testing
@testable import BoothPoses

/// Vision only finds arms with a Neural Engine. Every Mac has one, but not the virtual Mac of GitHub.
private let hasNeuralEngine = MLComputeDevice.allComputeDevices.contains {
    if case .neuralEngine = $0 { true } else { false }
}

struct PoseFinderTests {
    /// Vision starts at the bottom left and squeezes wide pictures.
    @Test func placesAreTrue() {
        #expect(PoseFinder.place(x: 0, y: 1, shape: 1.5) == [0, 0])
        #expect(PoseFinder.place(x: 1, y: 0, shape: 1.5) == [1.5, 1])
    }

    @Test(.enabled(if: hasNeuralEngine, "This machine has no Neural Engine"))
    func nobodyInAnEmptyPicture() async throws {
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
