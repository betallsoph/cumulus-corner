import CoreVideo
import Foundation
import Testing
@testable import BoothPoses

struct PoseTests {
    private func turned(_ body: Body, by degrees: Double) -> Body {
        let (s, c) = (sin(degrees * .pi / 180), cos(degrees * .pi / 180))
        return Body(body.points.mapValues { [$0.x * c - $0.y * s, $0.x * s + $0.y * c] })
    }

    @Test(arguments: Pose.all)
    func theSamePoseIsPerfect(pose: Pose) {
        #expect(abs(pose.score(of: pose.body) - 1) < 1e-9)
    }

    @Test(arguments: Pose.all)
    func sizeAndPlaceDoNotCount(pose: Pose) {
        let far = Body(pose.body.points.mapValues { $0 * 0.07 + [0.9, 0.4] })
        #expect(abs(pose.score(of: far) - 1) < 1e-9)
    }

    /// No pose passes for another one.
    @Test func posesAreFarApart() {
        for one in Pose.all {
            for other in Pose.all where other.id != one.id {
                #expect(one.score(of: other.body) < 0.6, "\(one.id), \(other.id)")
            }
        }
    }

    /// 15 of 60 degrees away is a quarter less, whichever way.
    @Test(arguments: [15.0, -15]) func aLittleOffIsALittleLess(degrees: Double) {
        for pose in Pose.all {
            #expect(abs(pose.score(of: turned(pose.body, by: degrees)) - 0.75) < 1e-9)
        }
    }

    @Test func aHiddenWristCostsItsPart() {
        let pose = Pose.all[0]
        var body = pose.body
        body.points[.leftWrist] = nil
        #expect(abs(pose.score(of: body) - 0.75) < 1e-9)
        #expect(pose.score(of: Body([:])) == 0)
    }

    @Test func theBestOfAGroupCounts() {
        let pose = Pose.all[0]
        #expect(abs(pose.score(of: [Pose.all[2].body, pose.body, Body([:])]) - 1) < 1e-9)
        #expect(pose.score(of: [Body]()) == 0)
    }

    @Test func flippingTwiceChangesNothing() {
        for pose in Pose.all { #expect(pose.body.flipped.flipped == pose.body) }
        #expect(Pose.all[0].body.flipped.points[.rightWrist] == [-3.7, 0.4])
    }

    @Test func idsAreDifferent() {
        #expect(Set(Pose.all.map(\.id)).count == Pose.all.count)
    }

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
