import BoothCore
import CoreGraphics
import Foundation
import ImageIO

/// The scenes this booth offers: every picture in one folder, or the painted ones while there is
/// none. A new picture needs no new app.
public struct SceneCatalog: Sendable {
    public struct Tile: Sendable {
        public let scene: BackgroundScene
        /// Small, for the panel.
        public let picture: CGImage
    }

    private let folder: URL

    /// Without a folder of its own: `Scenes` in the app's space on this Mac, next to `booth.json`.
    public init(
        folder: URL = .applicationSupportDirectory.appending(
            path: "Scenes", directoryHint: .isDirectory)
    ) {
        self.folder = folder
    }

    /// In the order of the file names. A file that is not a picture is left out.
    public func tiles() -> [Tile] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []
        let tiles = names.filter { !$0.hasPrefix(".") }
            .sorted { $0.localizedStandardCompare($1) == .orderedAscending }
            .compactMap { name in
                read(name, longestSide: 480).map { Tile(scene: Self.scene(of: name), picture: $0) }
            }
        guard tiles.isEmpty else { return tiles }
        return PaintedScene.allCases.compactMap { scene in
            scene.picture(width: 480, height: 320).map { Tile(scene: scene.about, picture: $0) }
        }
    }

    /// Large enough for the mirror and for a print. `nil` when it is gone meanwhile.
    public func picture(of id: String) -> CGImage? {
        if let painted = PaintedScene(id: id) { return painted.picture(width: 2700, height: 1800) }
        return read(id, longestSide: 3840)
    }

    /// "Đồi chè - Tea hill.jpg" has a name in both languages, "Hồ.jpg" the same in both.
    private static func scene(of file: String) -> BackgroundScene {
        let name = (file as NSString).deletingPathExtension
        let parts = name.split(separator: " - ", maxSplits: 1).map(String.init)
        return BackgroundScene(id: file, vi: parts.first ?? name, en: parts.last ?? name)
    }

    /// Upright, whichever way the camera was held.
    private func read(_ name: String, longestSide: Int) -> CGImage? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: longestSide,
        ]
        return CGImageSourceCreateWithURL(folder.appending(path: name) as CFURL, nil)
            .flatMap { CGImageSourceCreateThumbnailAtIndex($0, 0, options as CFDictionary) }
    }
}

extension PaintedScene {
    init?(id: String) {
        guard let found = Self.allCases.first(where: { $0.about.id == id }) else { return nil }
        self = found
    }

    var about: BackgroundScene {
        let (vi, en) =
            switch self {
            case .morning: ("Đồi buổi sáng", "Hills in the morning")
            case .evening: ("Đồi hoàng hôn", "Hills at sunset")
            case .night: ("Đồi ban đêm", "Hills at night")
            }
        return BackgroundScene(id: "painted-\(rawValue)", vi: vi, en: en)
    }
}
