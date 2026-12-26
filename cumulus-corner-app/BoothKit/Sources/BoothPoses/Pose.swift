import Foundation

/// A pose customers can copy. `body` is also what the faint figure on the screen is drawn from.
public struct Pose: Equatable, Identifiable, Sendable {
    /// Saved with the visit, so a pose keeps it for good.
    public let id: String
    public let body: Body

    public init(id: String, body: Body) {
        self.id = id
        self.body = body
    }

    /// An arm part that points this far away from the pose, in degrees, counts for nothing.
    static let farthest = 60.0

    /// From shoulder to elbow and from elbow to wrist, on both sides.
    private static let parts: [(from: Body.Joint, to: Body.Joint)] = [
        (.leftShoulder, .leftElbow), (.leftElbow, .leftWrist),
        (.rightShoulder, .rightElbow), (.rightElbow, .rightWrist),
    ]

    /// How well somebody copies the pose, 0 to 1. Only directions count, so it does not matter how
    /// tall people are or how far away they stand. An arm part the camera cannot see counts for
    /// nothing, or hiding an arm would be a way to win.
    public func score(of other: Body) -> Double {
        var (sum, count) = (0.0, 0.0)
        for part in Self.parts {
            guard let wanted = Self.direction(part, in: body) else { continue }
            count += 1
            guard let found = Self.direction(part, in: other) else { continue }
            let apart = abs(remainder(wanted - found, 360))
            sum += max(0, 1 - apart / Self.farthest)
        }
        return count > 0 ? sum / count : 0
    }

    /// Of several people, the one who does it best.
    public func score(of bodies: [Body]) -> Double {
        bodies.map { score(of: $0) }.max() ?? 0
    }

    private static func direction(_ part: (from: Body.Joint, to: Body.Joint), in body: Body)
        -> Double?
    {
        guard let from = body.points[part.from], let to = body.points[part.to], from != to
        else { return nil }
        return atan2(to.y - from.y, to.x - from.x) * 180 / .pi
    }
}

extension Pose {
    /// The first poses, for trying it out. Drawn as seen by the camera, with shoulders 2 apart.
    public static let all: [Pose] = [
        Pose(id: "arm-around-left", body: aroundLeft),
        Pose(id: "arm-around-right", body: aroundLeft.flipped),
        Pose(
            id: "hands-up",
            body: Body([
                .leftShoulder: [1, 0], .leftElbow: [1.9, -1], .leftWrist: [2.2, -2.4],
                .rightShoulder: [-1, 0], .rightElbow: [-1.9, -1], .rightWrist: [-2.2, -2.4],
            ])),
        Pose(
            id: "hands-on-hips",
            body: Body([
                .leftShoulder: [1, 0], .leftElbow: [2, 1.2], .leftWrist: [1, 2.2],
                .rightShoulder: [-1, 0], .rightElbow: [-2, 1.2], .rightWrist: [-1, 2.2],
            ])),
    ]

    /// The left arm lies around somebody's shoulders, the right one hangs down.
    private static let aroundLeft = Body([
        .leftShoulder: [1, 0], .leftElbow: [2.4, 0.1], .leftWrist: [3.7, 0.4],
        .rightShoulder: [-1, 0], .rightElbow: [-1.2, 1.4], .rightWrist: [-1.2, 2.7],
    ])
}
