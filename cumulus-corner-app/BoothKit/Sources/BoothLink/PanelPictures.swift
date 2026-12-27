import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

/// The pictures on the panel, all of them small.
public struct PanelPictures: Sendable {
    public private(set) var images: [PictureName: CGImage]
    /// Another number after every change.
    public private(set) var revision = 0

    public init(_ images: [PictureName: CGImage] = [:]) {
        self.images = images
    }

    subscript(name: PictureName) -> CGImage? {
        get { images[name] }
        set {
            images[name] = newValue
            revision += 1
        }
    }

    /// First what somebody is waiting for.
    var names: [PictureName] { images.keys.sorted { $0.rank < $1.rank } }

    mutating func keep(only names: [PictureName]) {
        let names = Set(names)
        guard images.keys.contains(where: { !names.contains($0) }) else { return }
        images = images.filter { names.contains($0.key) }
        revision += 1
    }

    /// The next customers never see the photos of the last ones, not even for a moment.
    mutating func dropPhotos() {
        images = images.filter { if case .photo = $0.key { false } else { true } }
        revision += 1
    }
}

extension PictureName {
    fileprivate var rank: Int {
        switch self {
        case .payCode: 0
        case .photo(let number): number
        case .scene, .character: .max
        }
    }
}

enum PictureFile {
    /// Photos and scenes as JPEG. A character has a see-through edge and a code has to stay sharp,
    /// so those are PNG.
    @concurrent static func make(_ image: CGImage, for name: PictureName) async -> Data? {
        let type: UTType =
            switch name {
            case .photo, .scene: .jpeg
            case .character, .payCode: .png
            }
        let data = NSMutableData()
        guard
            let file = CGImageDestinationCreateWithData(
                data, type.identifier as CFString, 1, nil)
        else { return nil }
        let quality = [kCGImageDestinationLossyCompressionQuality: 0.8] as CFDictionary
        CGImageDestinationAddImage(file, image, quality)
        return CGImageDestinationFinalize(file) ? data as Data : nil
    }

    @concurrent static func read(_ data: Data) async -> CGImage? {
        let options = [kCGImageSourceShouldCacheImmediately: true] as CFDictionary
        return CGImageSourceCreateWithData(data as CFData, nil)
            .flatMap { CGImageSourceCreateImageAtIndex($0, 0, options) }
    }
}
