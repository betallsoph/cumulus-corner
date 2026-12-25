import CoreGraphics

/// Three scenes painted in code, for a booth that has no pictures of its own yet.
public enum PaintedScene: String, CaseIterable, Sendable {
    case morning, evening, night

    private struct Colors {
        var ground: Int
        var sky: Int
        var light: Int
        /// The farthest hill first.
        var hills: [Int]
    }

    private var colors: Colors {
        switch self {
        case .morning:
            Colors(
                ground: 0xF7D9B0, sky: 0x7FB2DE, light: 0xFFF3D6,
                hills: [0x7C9DB0, 0x4F7F73, 0x2F5D45])
        case .evening:
            Colors(
                ground: 0xF9B27C, sky: 0x6E6AA8, light: 0xFFE2B0,
                hills: [0x9A7391, 0x6B5478, 0x3F3A56])
        case .night:
            Colors(
                ground: 0x4A5F8C, sky: 0x101A38, light: 0xF3EFDC,
                hills: [0x34466E, 0x24345A, 0x162242])
        }
    }

    /// Hills under a sky, drawn 1800 x 1200 and then made as large as wanted.
    public func picture(width: Int, height: Int) -> CGImage? {
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue),
            let air = CGGradient(
                colorsSpace: space, colors: [color(colors.ground), color(colors.sky)] as CFArray,
                locations: nil)
        else { return nil }
        context.scaleBy(x: CGFloat(width) / 1800, y: CGFloat(height) / 1200)
        context.drawLinearGradient(
            air, start: .zero, end: CGPoint(x: 0, y: 1200), options: [])
        context.setFillColor(color(colors.light))
        context.fillEllipse(in: CGRect(x: 1400, y: 930, width: 140, height: 140))
        let shapes: [(top: CGFloat, wave: CGFloat, length: CGFloat)] = [
            (760, 80, 330), (620, 60, 250), (470, 40, 410),
        ]
        for (shape, hill) in zip(shapes, colors.hills) {
            context.move(to: .zero)
            for x in stride(from: CGFloat(0), through: 1800, by: 10) {
                context.addLine(
                    to: CGPoint(
                        x: x, y: shape.top + shape.wave * sin(x / shape.length * 2 + shape.top)))
            }
            context.addLine(to: CGPoint(x: 1800, y: 0))
            context.setFillColor(color(hill))
            context.fillPath()
        }
        return context.makeImage()
    }

    private func color(_ hex: Int) -> CGColor {
        CGColor(
            srgbRed: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
            blue: CGFloat(hex & 255) / 255, alpha: 1)
    }
}
