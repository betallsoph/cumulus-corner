import BoothCore
import CoreGraphics
import Foundation

/// Who can stand next to the customers: every folder with pictures of one character, or the drawn
/// ones while there is none.
///
/// A character is a folder named like a scene, "Gấu - Bear", with `body.png` and, when an arm lies
/// on the customers' shoulders, `arm.png`. Both have the same size and a clear background, and
/// show the character as the camera would see it: at the right edge of the photo and as high as
/// the photo.
public struct CharacterCatalog: Sendable {
    public struct Tile: Sendable {
        public let character: BoothCharacter
        /// Small and with a clear background, for the panel.
        public let picture: CGImage
    }

    /// The body stands behind the customers, the arm lies in front of them.
    public struct Parts: Sendable {
        public let body: CGImage
        public let arm: CGImage?
    }

    private let folder: URL

    /// Without a folder of its own: `Characters` in the app's space on this Mac.
    public init(
        folder: URL = .applicationSupportDirectory.appending(
            path: "Characters", directoryHint: .isDirectory)
    ) {
        self.folder = folder
    }

    /// In the order of the folder names. A folder without a body is left out.
    public func tiles() -> [Tile] {
        let tiles = PictureFile.names(in: folder).compactMap { name in
            read(name, longestSide: 360).flatMap(\.whole).map { picture in
                let (vi, en) = PictureFile.words(in: name)
                return Tile(character: BoothCharacter(id: name, vi: vi, en: en), picture: picture)
            }
        }
        guard tiles.isEmpty else { return tiles }
        return DrawnCharacter.allCases.compactMap { drawn in
            drawn.parts(height: 360)?.whole.map { Tile(character: drawn.about, picture: $0) }
        }
    }

    /// Large enough for a print. `nil` when it is gone meanwhile.
    public func parts(of id: String) -> Parts? {
        if let drawn = DrawnCharacter.allCases.first(where: { $0.about.id == id }) {
            return drawn.parts(height: 2400)
        }
        return read(id, longestSide: 3200)
    }

    private func read(_ name: String, longestSide: Int) -> Parts? {
        let place = folder.appending(path: name, directoryHint: .isDirectory)
        func picture(_ file: String) -> CGImage? {
            PictureFile.read(place.appending(path: file), longestSide: longestSide)
        }
        return picture("body.png").map { Parts(body: $0, arm: picture("arm.png")) }
    }
}

extension CharacterCatalog.Parts {
    /// Both on top of each other, as if nobody stood between them.
    var whole: CGImage? {
        guard let arm else { return body }
        guard let context = CGContext.clear(width: body.width, height: body.height) else { return nil }
        let place = CGRect(x: 0, y: 0, width: body.width, height: body.height)
        context.draw(body, in: place)
        context.draw(arm, in: place)
        return context.makeImage()
    }
}

extension DrawnCharacter {
    var about: BoothCharacter {
        let (vi, en) =
            switch self {
            case .bear: ("Gấu", "Bear")
            case .cow: ("Bò sữa", "Cow")
            }
        return BoothCharacter(id: "drawn-\(rawValue)", vi: vi, en: en)
    }
}
