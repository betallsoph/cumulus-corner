import CoreGraphics
import Foundation
import ImageIO

/// Pictures the shop puts into a folder. A new one needs no new app.
enum PictureFile {
    /// In the order of the names. Hidden files are left out.
    static func names(in folder: URL) -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? [])
            .filter { !$0.hasPrefix(".") }
            .sorted { $0.localizedStandardCompare($1) == .orderedAscending }
    }

    /// "Đồi chè - Tea hill.jpg" has a name in both languages, "Hồ.jpg" the same in both.
    static func words(in file: String) -> (vi: String, en: String) {
        let name = (file as NSString).deletingPathExtension
        let parts = name.split(separator: " - ", maxSplits: 1).map(String.init)
        return (parts.first ?? name, parts.last ?? name)
    }

    /// Upright, whichever way the camera was held.
    static func read(_ file: URL, longestSide: Int) -> CGImage? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: longestSide,
        ]
        return CGImageSourceCreateWithURL(file as CFURL, nil)
            .flatMap { CGImageSourceCreateThumbnailAtIndex($0, 0, options as CFDictionary) }
    }
}
