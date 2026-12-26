/// A pose customers can copy. `body` is also what the figure on the screen is drawn from.
public struct Pose: Equatable, Identifiable, Sendable {
    /// Saved with the visit, so a pose keeps it for good.
    public let id: String
    public let vi: String
    public let en: String
    public let body: Body

    /// The cosine of 60 degrees. An arm part that points further away counts for nothing.
    static let farthest = 0.5
    /// From here on it counts as copied, for example with every arm part 28 degrees off.
    public static let goodEnough = 0.75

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
            sum += max(0, ((wanted * found).sum() - Self.farthest) / (1 - Self.farthest))
        }
        return count > 0 ? sum / count : 0
    }

    /// Of several people, the one who does it best.
    public func score(of bodies: [Body]) -> Double {
        bodies.map { score(of: $0) }.max() ?? 0
    }

    /// One long, whatever the length of the arm.
    private static func direction(
        _ part: (from: Body.Joint, to: Body.Joint), in body: Body
    ) -> SIMD2<Double>? {
        guard let from = body.points[part.from], let to = body.points[part.to], from != to
        else { return nil }
        let way = to - from
        return way / (way * way).sum().squareRoot()
    }
}

extension Pose {
    /// The first poses, for trying it out. Drawn as seen by the camera, with shoulders 2 apart.
    public static let all: [Pose] = [
        Pose(
            id: "arm-around-left", vi: "Khoác vai bên trái", en: "Arm around, left",
            body: aroundLeft),
        Pose(
            id: "arm-around-right", vi: "Khoác vai bên phải", en: "Arm around, right",
            body: aroundLeft.flipped),
        Pose(
            id: "hands-up", vi: "Giơ hai tay", en: "Hands up",
            body: Body([
                .leftShoulder: [1, 0], .leftElbow: [1.9, -1], .leftWrist: [2.2, -2.4],
                .rightShoulder: [-1, 0], .rightElbow: [-1.9, -1], .rightWrist: [-2.2, -2.4],
            ])),
        Pose(
            id: "hands-on-hips", vi: "Chống nạnh", en: "Hands on hips",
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
