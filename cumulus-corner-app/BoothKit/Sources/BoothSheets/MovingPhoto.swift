import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// The photos of a visit one after the other, as a GIF that never stops.
public enum MovingPhoto {
    static let secondsPerPhoto = 0.5
    /// Large enough for a phone. A GIF grows quickly with its size.
    public static let longestSide = 720

    /// `nil` for fewer than two photos: one picture does not move.
    public static func gif(of photos: [CGImage]) throws -> Data? {
        guard let first = photos.first, photos.count > 1 else { return nil }
        let gif = NSMutableData()
        guard
            let writer = CGImageDestinationCreateWithData(
                gif, UTType.gif.identifier as CFString, photos.count, nil)
        else { throw SheetError.cannotDraw }
        let forever = [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFLoopCount: 0]]
        CGImageDestinationSetProperties(writer, forever as CFDictionary)
        let pause = [kCGImagePropertyGIFDictionary: [kCGImagePropertyGIFDelayTime: secondsPerPhoto]]
        for photo in photos {
            let frame = try fill(CGSize(width: first.width, height: first.height), with: photo)
            CGImageDestinationAddImage(writer, frame, pause as CFDictionary)
        }
        guard CGImageDestinationFinalize(writer) else { throw SheetError.cannotDraw }
        return gif as Data
    }

    /// All pictures of a GIF have one size. A photo of another shape loses its edges.
    private static func fill(_ size: CGSize, with photo: CGImage) throws -> CGImage {
        let old = CGSize(width: photo.width, height: photo.height)
        if old == size { return photo }
        let scale = max(size.width / old.width, size.height / old.height)
        let new = CGSize(width: old.width * scale, height: old.height * scale)
        guard
            let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: Int(size.width), height: Int(size.height), bitsPerComponent: 8,
                bytesPerRow: 0, space: space,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { throw SheetError.cannotDraw }
        context.interpolationQuality = .high
        context.draw(
            photo,
            in: CGRect(
                x: (size.width - new.width) / 2, y: (size.height - new.height) / 2,
                width: new.width, height: new.height))
        guard let frame = context.makeImage() else { throw SheetError.cannotDraw }
        return frame
    }
}
