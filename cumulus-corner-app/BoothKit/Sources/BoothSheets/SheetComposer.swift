import BoothCore
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// Draws the finished sheet. The big screen shows this same picture, so what customers see is
/// what the printer gets.
public enum SheetComposer {
    /// Every photo fills its place and loses the same amount on both sides, like the mirror.
    /// Places without a photo stay gray, and places for the QR code stay white without one.
    public static func compose(
        _ layout: SheetLayout, photos: [CGImage], code: QRCode? = nil
    ) throws -> CGImage {
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: layout.width, height: layout.height, bitsPerComponent: 8,
                bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { throw SheetError.cannotDraw }
        context.interpolationQuality = .high
        context.setFillColor(gray(1))
        context.fill(CGRect(x: 0, y: 0, width: layout.width, height: layout.height))

        for box in layout.boxes {
            // Core Graphics counts from the bottom, the layout from the top.
            let place = CGRect(
                x: box.x, y: layout.height - box.y - box.height, width: box.width,
                height: box.height)
            if photos.indices.contains(box.photo) {
                let photo = photos[box.photo]
                let part = crop(
                    width: photo.width, height: photo.height, to: place.width / place.height)
                guard let visible = photo.cropping(to: part) else { throw SheetError.cannotDraw }
                context.draw(visible, in: place)
            } else {
                context.setFillColor(gray(0.9))
                context.fill(place)
            }
        }

        if let code {
            for place in layout.codes ?? [] {
                code.draw(
                    in: context,
                    place: CGRect(
                        x: place.x, y: layout.height - place.y - place.size, width: place.size,
                        height: place.size))
            }
        }

        // A short mark at both ends of every cut; a whole line would show if the cut is off.
        context.setFillColor(gray(0.6))
        for cut in layout.cuts {
            for y in [0, layout.height - 24] {
                context.fill(CGRect(x: cut - 1, y: y, width: 2, height: 24))
            }
        }
        guard let sheet = context.makeImage() else { throw SheetError.cannotDraw }
        return sheet
    }

    /// The printer takes sheets standing up. One lying on its side is turned by a quarter, without
    /// touching a pixel.
    public static func forPrinter(_ sheet: CGImage) throws -> CGImage {
        guard sheet.width > sheet.height else { return sheet }
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: sheet.height, height: sheet.width, bitsPerComponent: 8,
                bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { throw SheetError.cannotDraw }
        context.interpolationQuality = .none
        // The left edge of the sheet becomes the top.
        context.concatenate(
            CGAffineTransform(a: 0, b: -1, c: 1, d: 0, tx: 0, ty: CGFloat(sheet.width)))
        context.draw(sheet, in: CGRect(x: 0, y: 0, width: sheet.width, height: sheet.height))
        guard let turned = context.makeImage() else { throw SheetError.cannotDraw }
        return turned
    }

    private static func gray(_ value: CGFloat) -> CGColor {
        CGColor(srgbRed: value, green: value, blue: value, alpha: 1)
    }

    /// The largest part with the wanted shape, from the middle.
    static func crop(width: Int, height: Int, to shape: Double) -> CGRect {
        let width = Double(width)
        let height = Double(height)
        let size =
            width / height > shape
            ? CGSize(width: height * shape, height: height)
            : CGSize(width: width, height: width / shape)
        return CGRect(
            origin: CGPoint(x: (width - size.width) / 2, y: (height - size.height) / 2),
            size: size
        ).integral.intersection(CGRect(x: 0, y: 0, width: width, height: height))
    }

    /// A PNG that says 300 pixels per inch, so it prints at exactly 4x6.
    public static func png(_ sheet: CGImage) throws -> Data {
        let file = NSMutableData()
        guard
            let writer = CGImageDestinationCreateWithData(
                file, UTType.png.identifier as CFString, 1, nil)
        else { throw SheetError.cannotDraw }
        let resolution = [kCGImagePropertyDPIWidth: 300, kCGImagePropertyDPIHeight: 300]
        CGImageDestinationAddImage(writer, sheet, resolution as CFDictionary)
        guard CGImageDestinationFinalize(writer) else { throw SheetError.cannotDraw }
        return file as Data
    }
}
