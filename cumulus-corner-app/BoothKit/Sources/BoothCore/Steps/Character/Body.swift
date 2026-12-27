/// The points of one person that a pose needs. Left and right are the person's own, so in a camera
/// picture, which is not a mirror, the left shoulder is further to the right.
public struct Body: Equatable, Sendable {
    public enum Joint: String, CaseIterable, Sendable {
        case leftShoulder, leftElbow, leftWrist
        case rightShoulder, rightElbow, rightWrist
    }

    /// `x` goes right and `y` goes down, both in the same unit, so angles are true.
    public var points: [Joint: SIMD2<Double>]

    public init(_ points: [Joint: SIMD2<Double>]) {
        self.points = points
    }

    /// The same body doing the same with its other side, which is also how a mirror shows it.
    public var flipped: Body {
        Body(
            Dictionary(
                uniqueKeysWithValues: points.map { joint, point in
                    (joint.otherSide, SIMD2(-point.x, point.y))
                }))
    }
}

extension Body.Joint {
    var otherSide: Self {
        switch self {
        case .leftShoulder: .rightShoulder
        case .leftElbow: .rightElbow
        case .leftWrist: .rightWrist
        case .rightShoulder: .leftShoulder
        case .rightElbow: .leftElbow
        case .rightWrist: .leftWrist
        }
    }
}
