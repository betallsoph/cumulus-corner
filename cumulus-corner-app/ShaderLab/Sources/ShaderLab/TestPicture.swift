import AppKit

/// The picture effects are tried on, drawn in code: a scene with two people, skin tones,
/// color ramps and text. No real photo is kept in the repository.
enum TestPicture {
    /// 1800 x 1200 is the size of a 4x6 print. `onlyScene` leaves out the people, ramps and text,
    /// for the mirror.
    static func draw(width: Int = 1800, height: Int = 1200, onlyScene: Bool = false) -> CGImage {
        let context = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        context.scaleBy(x: CGFloat(width) / 1800, y: CGFloat(height) / 1200)
        let old = NSGraphicsContext.current
        NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
        defer { NSGraphicsContext.current = old }

        ramp(CGRect(x: 0, y: 0, width: 1800, height: 1200), from: 0xF7D9B0, to: 0x7FB2DE, upward: true)
        fill(0xFFF3D6, circle: CGRect(x: 1400, y: 930, width: 140, height: 140))
        hill(0x7C9DB0, top: 760, wave: 80, length: 330)
        hill(0x4F7F73, top: 620, wave: 60, length: 250)
        hill(0x2F5D45, top: 470, wave: 40, length: 410)
        if onlyScene { return context.makeImage()! }
        person(x: 740, top: 900, shirt: 0xD9534F, hair: 0x2B1D16, skin: 0xEDBE9A)
        person(x: 1050, top: 840, shirt: 0xF2C14E, hair: 0x4A2C1D, skin: 0xA8714B)

        let tones = [0xF6D7C3, 0xEDBE9A, 0xD9A074, 0xB97F55, 0x8A5A3A, 0x4E3022]
        for (index, tone) in tones.enumerated() {
            fill(tone, box: CGRect(x: index * 300, y: 160, width: 300, height: 90))
        }
        ramp(CGRect(x: 0, y: 120, width: 1800, height: 40), from: 0x000000, to: 0xFFFFFF)
        ramp(CGRect(x: 0, y: 80, width: 1800, height: 40), from: 0x000000, to: 0xFF0000)
        ramp(CGRect(x: 0, y: 40, width: 1800, height: 40), from: 0x000000, to: 0x00FF00)
        ramp(CGRect(x: 0, y: 0, width: 1800, height: 40), from: 0x000000, to: 0x0000FF)
        text("Cumulus Corner", size: 84, at: CGPoint(x: 60, y: 1060))
        text("Chữ nhỏ để xem còn nét không 0123456789", size: 26, at: CGPoint(x: 64, y: 1020))
        return context.makeImage()!
    }

    private static func color(_ hex: Int) -> NSColor {
        NSColor(
            srgbRed: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
            blue: CGFloat(hex & 255) / 255, alpha: 1)
    }

    private static func fill(_ hex: Int, box: CGRect) {
        color(hex).setFill()
        NSBezierPath(rect: box).fill()
    }

    private static func fill(_ hex: Int, circle: CGRect) {
        color(hex).setFill()
        NSBezierPath(ovalIn: circle).fill()
    }

    private static func ramp(_ box: CGRect, from: Int, to: Int, upward: Bool = false) {
        NSGradient(starting: color(from), ending: color(to))?.draw(in: box, angle: upward ? 90 : 0)
    }

    private static func hill(_ hex: Int, top: CGFloat, wave: CGFloat, length: CGFloat) {
        let path = NSBezierPath()
        path.move(to: .zero)
        for x in stride(from: CGFloat(0), through: 1800, by: 10) {
            path.line(to: CGPoint(x: x, y: top + wave * sin(x / length * 2 + top)))
        }
        path.line(to: CGPoint(x: 1800, y: 0))
        color(hex).setFill()
        path.fill()
    }

    private static func person(x: CGFloat, top: CGFloat, shirt: Int, hair: Int, skin: Int) {
        color(shirt).setFill()
        NSBezierPath(
            roundedRect: CGRect(x: x - 170, y: 100, width: 340, height: top - 400), xRadius: 150,
            yRadius: 150
        ).fill()
        fill(skin, circle: CGRect(x: x - 45, y: top - 340, width: 90, height: 140))
        fill(hair, circle: CGRect(x: x - 122, y: top - 262, width: 244, height: 282))
        fill(skin, circle: CGRect(x: x - 98, y: top - 262, width: 196, height: 226))
    }

    private static func text(_ words: String, size: CGFloat, at point: CGPoint) {
        words.draw(
            at: point,
            withAttributes: [.font: NSFont.boldSystemFont(ofSize: size), .foregroundColor: color(0x1D2B3A)])
    }
}
