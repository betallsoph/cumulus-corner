import CoreGraphics

/// Two characters drawn in code, for trying it out until the shop has its own.
public enum DrawnCharacter: String, CaseIterable, Sendable {
    case bear, cow

    /// Drawn 1000 x 1200, from the bottom left. The hand ends at the left edge, 0.42 of the height
    /// up.
    private static let size = CGSize(width: 1000, height: 1200)

    public func parts(height: Int) -> CharacterCatalog.Parts? {
        guard let body = draw(height, body), let arm = draw(height, arm) else { return nil }
        return CharacterCatalog.Parts(body: body, arm: arm)
    }

    private func draw(_ height: Int, _ shapes: [Shape]) -> CGImage? {
        let scale = CGFloat(height) / Self.size.height
        guard let context = CGContext.clear(width: Int(Self.size.width * scale), height: height)
        else { return nil }
        context.scaleBy(x: scale, y: scale)
        context.setLineCap(.round)
        context.setLineJoin(.round)
        for shape in shapes { shape.draw(in: context, line: line) }
        return context.makeImage()
    }

    private var line: Int { self == .bear ? 0x3B2A1E : 0x2E2A28 }

    // MARK: Shapes

    /// The arm around the customers comes in front of them, so it is a picture of its own.
    private var arm: [Shape] {
        [.limb(from: [480, 500], over: [340, 610], to: [190, 500], self == .bear ? 0x9A6B43 : 0xF7F3EC)]
    }

    private var body: [Shape] {
        switch self {
        case .bear:
            let (fur, light) = (0x9A6B43, 0xD9B48A)
            return [
                .limb(from: [860, 520], over: [960, 400], to: [930, 240], fur),
                .oval([650, 185], [270, 435], fur),
                .oval([650, 160], [175, 310], light, hasLine: false),
                .oval([495, 945], [80, 80], fur), .oval([805, 945], [80, 80], fur),
                .oval([495, 945], [42, 42], light, hasLine: false),
                .oval([805, 945], [42, 42], light, hasLine: false),
                .oval([650, 790], [215, 215], fur),
                .oval([650, 725], [105, 75], light, hasLine: false),
                .oval([650, 760], [36, 24], line, hasLine: false),
                .oval([560, 835], [19, 19], line, hasLine: false),
                .oval([740, 835], [19, 19], line, hasLine: false),
                .smile(from: [610, 700], over: [650, 665], to: [690, 700]),
            ]
        case .cow:
            let (hide, patch, horn, nose) = (0xF7F3EC, 0x4A4340, 0xE8D9B5, 0xEDB3A8)
            return [
                .limb(from: [860, 520], over: [960, 400], to: [930, 240], hide),
                .oval([650, 185], [270, 435], hide),
                .oval([560, 380], [90, 70], patch, hasLine: false),
                .oval([770, 200], [85, 110], patch, hasLine: false),
                .horn([[530, 960], [490, 1040], [540, 1100], [590, 1050], [600, 985]], horn),
                .horn([[770, 960], [810, 1040], [760, 1100], [710, 1050], [700, 985]], horn),
                .oval([415, 880], [95, 50], patch), .oval([885, 880], [95, 50], hide),
                .oval([650, 800], [195, 205], hide),
                .oval([560, 860], [80, 95], patch, hasLine: false),
                .oval([650, 690], [150, 90], nose),
                .oval([595, 700], [16, 22], line, hasLine: false),
                .oval([705, 700], [16, 22], line, hasLine: false),
                .oval([570, 850], [30, 30], 0xFFFFFF, hasLine: false),
                .oval([570, 850], [19, 19], line, hasLine: false),
                .oval([730, 850], [19, 19], line, hasLine: false),
            ]
        }
    }
}

private enum Shape {
    case oval(_ middle: SIMD2<Double>, _ radius: SIMD2<Double>, _ color: Int, hasLine: Bool = true)
    case limb(from: SIMD2<Double>, over: SIMD2<Double>, to: SIMD2<Double>, _ color: Int)
    case smile(from: SIMD2<Double>, over: SIMD2<Double>, to: SIMD2<Double>)
    /// Foot, bend, tip, bend, foot.
    case horn(_ points: [SIMD2<Double>], _ color: Int)

    private static let lineWidth: CGFloat = 10
    private static let limbWidth: CGFloat = 120

    func draw(in context: CGContext, line: Int) {
        context.setStrokeColor(.hex(line))
        context.setLineWidth(Self.lineWidth)
        switch self {
        case .oval(let middle, let radius, let color, let hasLine):
            context.setFillColor(.hex(color))
            context.addEllipse(
                in: CGRect(
                    x: middle.x - radius.x, y: middle.y - radius.y, width: radius.x * 2,
                    height: radius.y * 2))
            context.drawPath(using: hasLine ? .fillStroke : .fill)
        case .limb(let start, let over, let end, let color):
            // Twice, so the wider one underneath is its line.
            for (width, color) in [(Self.limbWidth + 2 * Self.lineWidth, line), (Self.limbWidth, color)] {
                context.setLineWidth(width)
                context.setStrokeColor(.hex(color))
                context.move(to: start.point)
                context.addQuadCurve(to: end.point, control: over.point)
                context.strokePath()
            }
        case .smile(let start, let over, let end):
            context.move(to: start.point)
            context.addQuadCurve(to: end.point, control: over.point)
            context.strokePath()
        case .horn(let points, let color):
            context.setFillColor(.hex(color))
            context.move(to: points[0].point)
            context.addQuadCurve(to: points[2].point, control: points[1].point)
            context.addQuadCurve(to: points[4].point, control: points[3].point)
            context.closePath()
            context.drawPath(using: .fillStroke)
        }
    }
}

extension SIMD2<Double> {
    fileprivate var point: CGPoint { CGPoint(x: x, y: y) }
}

extension CGColor {
    /// 0xRRGGBB
    static func hex(_ number: Int) -> CGColor {
        CGColor(
            srgbRed: CGFloat(number >> 16 & 255) / 255, green: CGFloat(number >> 8 & 255) / 255,
            blue: CGFloat(number & 255) / 255, alpha: 1)
    }
}

extension CGContext {
    /// Clear everywhere until something is drawn.
    static func clear(width: Int, height: Int) -> CGContext? {
        guard let space = CGColorSpace(name: CGColorSpace.displayP3) else { return nil }
        let context = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
        context?.interpolationQuality = .high
        return context
    }
}
