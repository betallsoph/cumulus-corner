import AppKit
import BoothScenes

/// The picture effects are tried on, drawn in code: a scene with two people, skin tones,
/// color ramps and text. No real photo is kept in the repository.
enum TestPicture {
    /// 1800 x 1200 is the size of a 4x6 print.
    static func draw(width: Int = 1800, height: Int = 1200) -> CGImage {
        let context = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        context.scaleBy(x: CGFloat(width) / 1800, y: CGFloat(height) / 1200)
        let old = NSGraphicsContext.current
        NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
        defer { NSGraphicsContext.current = old }

        context.draw(scene(width: width, height: height), in: CGRect(x: 0, y: 0, width: 1800, height: 1200))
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

    /// Without people, for the mirror.
    static func scene(width: Int = 2700, height: Int = 1800) -> CGImage {
        PaintedScene.morning.picture(width: width, height: height)!
    }

    /// Nothing at all, so the mirror shows the real room.
    static func clear(width: Int = 2700, height: Int = 1800) -> CGImage {
        seeThrough(width, height).makeImage()!
    }

    /// Only an arm that reaches in from the right, for lying on somebody's shoulder.
    static func arm(width: Int = 2700, height: Int = 1800) -> CGImage {
        let context = seeThrough(width, height)
        context.scaleBy(x: CGFloat(width) / 2700, y: CGFloat(height) / 1800)
        context.setLineCap(.round)
        context.setLineWidth(210)
        context.setStrokeColor(color(0x8A5A3A).cgColor)
        context.addLines(between: [
            CGPoint(x: 2800, y: 700), CGPoint(x: 2050, y: 860), CGPoint(x: 1500, y: 760),
        ])
        context.strokePath()
        return context.makeImage()!
    }

    private static func seeThrough(_ width: Int, _ height: Int) -> CGContext {
        CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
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

    private static func ramp(_ box: CGRect, from: Int, to: Int) {
        NSGradient(starting: color(from), ending: color(to))?.draw(in: box, angle: 0)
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
