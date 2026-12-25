import CoreGraphics
import Foundation
import ImageIO

public enum PhotoReader {
    /// The size written in the file, before it is turned upright.
    public static func size(of file: Data) -> CGSize? {
        guard let source = CGImageSourceCreateWithData(file as CFData, nil),
            let facts = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
            let width = facts[kCGImagePropertyPixelWidth] as? Int,
            let height = facts[kCGImagePropertyPixelHeight] as? Int
        else { return nil }
        return CGSize(width: width, height: height)
    }

    /// Opens a photo file, upright, with its longer side at most `longestSide` pixels.
    public static func read(_ file: Data, longestSide: Int) -> CGImage? {
        guard let source = CGImageSourceCreateWithData(file as CFData, nil) else { return nil }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: longestSide,
        ]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
    }
}
