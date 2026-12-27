import Foundation
import Testing
@testable import BoothCore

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

    /// Nobody holds an arm exactly like the figure, so a little off still counts as copied.
    @Test(arguments: [15.0, -15]) func aLittleOffIsALittleLess(degrees: Double) {
        for pose in Pose.all {
            #expect(abs(pose.score(of: turned(pose.body, by: degrees)) - 0.932) < 0.001)
            #expect(pose.score(of: turned(pose.body, by: degrees * 2)) < Pose.goodEnough)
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
}
