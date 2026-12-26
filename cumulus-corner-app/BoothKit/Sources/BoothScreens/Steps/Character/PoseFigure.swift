import BoothCore
import BoothDesign
import SwiftUI

/// Somebody doing the pose, the way a mirror shows it.
struct PoseFigure: View {
    /// Where the middle of the shoulders is, and how large everything gets.
    struct Place {
        /// From the left edge, in heights of the picture. `nil`: in the middle.
        var x: Double?
        /// From the top edge, in heights of the picture.
        var y: Double
        /// Half the width of the shoulders, in heights of the picture.
        var unit: Double

        /// On the mirror, as large as somebody who stands in front of the booth.
        static let middle = Place(x: nil, y: 0.56, unit: 0.125)
        /// Under the arm of a character, which stands at the left edge of the mirror. This fits the
        /// drawn characters, and pictures made like them.
        static let nextToCharacter = Place(x: 0.79, y: 0.58, unit: 0.125)
        /// The whole figure on a tile.
        static let tile = Place(x: nil, y: 0.46, unit: 0.17)
    }

    let pose: Pose
    let place: Place
    var isCopied = false

    /// In half shoulder widths, like the pose itself.
    private static let head = (middle: SIMD2(0, -1.35), radius: 0.6)
    private static let hips = (x: 0.7, y: 2.5)
    private static let limb = 0.44

    var body: some View {
        Canvas { context, size in
            // On the finished layer, so the parts do not shine through each other.
            context.opacity = 0.6
            context.drawLayer { layer in
                draw(in: &layer, size, color: .black, line: size.height * 0.012)
                draw(in: &layer, size, color: isCopied ? Theme.blue200 : .white, line: 0)
            }
        }
        .accessibilityHidden(true)
    }

    /// Every part `line` wider than it is, so the first one drawn is the border of the second.
    private func draw(
        in layer: inout GraphicsContext, _ size: CGSize, color: Color, line: CGFloat
    ) {
        let unit = size.height * place.unit
        let origin = CGPoint(
            x: place.x.map { $0 * size.height } ?? size.width / 2, y: size.height * place.y)
        func point(_ part: SIMD2<Double>) -> CGPoint {
            CGPoint(x: origin.x + part.x * unit, y: origin.y + part.y * unit)
        }
        let limbs = StrokeStyle(lineWidth: Self.limb * unit + 2 * line, lineCap: .round, lineJoin: .round)

        var trunk = Path()
        trunk.addLines([
            point([-1, 0]), point([1, 0]), point([Self.hips.x, Self.hips.y]),
            point([-Self.hips.x, Self.hips.y]),
        ])
        trunk.closeSubpath()
        layer.fill(trunk, with: .color(color))
        layer.stroke(trunk, with: .color(color), style: limbs)

        let radius = Self.head.radius * unit + line
        let middle = point(Self.head.middle)
        layer.fill(
            Path(
                ellipseIn: CGRect(
                    x: middle.x - radius, y: middle.y - radius, width: 2 * radius,
                    height: 2 * radius)),
            with: .color(color))

        let points = pose.body.flipped.points
        for arm in [
            [BoothCore.Body.Joint.leftShoulder, .leftElbow, .leftWrist],
            [.rightShoulder, .rightElbow, .rightWrist],
        ] {
            var path = Path()
            path.addLines(arm.compactMap { points[$0].map(point) })
            layer.stroke(path, with: .color(color), style: limbs)
        }
    }
}
