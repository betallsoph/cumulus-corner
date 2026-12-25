import CoreGraphics
import Foundation
import ImageIO

/// Reads a photo the person picked. It is only read, never copied.
enum Photo {
    struct Unreadable: Error {}

    static func read(_ file: URL, longestSide: Int) throws -> CGImage {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            // Turns the photo the way the camera was held.
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: longestSide,
        ]
        guard let reader = CGImageSourceCreateWithURL(file as CFURL, nil),
            let image = CGImageSourceCreateThumbnailAtIndex(reader, 0, options as CFDictionary)
        else { throw Unreadable() }
        return image
    }
}
