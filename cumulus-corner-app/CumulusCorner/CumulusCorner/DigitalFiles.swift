import BoothSheets
import BoothStore
import Foundation

/// Everything customers can download. It is made once, from what is in the folder of the visit.
nonisolated enum DigitalFiles {
    nonisolated struct Copy: Equatable, Sendable {
        /// What the server calls it.
        var name: String
        /// Where it is in the folder.
        var path: String
    }

    static let gif = "gif-1.gif"
    static let film = "video-1.mp4"

    /// The sheet, every photo as a JPEG, and the GIF and the fast film of these where they are
    /// wanted. The photos matter more than those two, so they never wait for them.
    @concurrent
    static func make(
        in folder: SessionFolder, withGIF: Bool, withFilm: Bool
    ) async throws -> [Copy] {
        var copies: [Copy] = []
        for photo in try folder.photos() {
            guard let number = SessionFolder.number(ofPhoto: photo) else { continue }
            let name = "photo-\(number).jpg"
            if !folder.has(SessionFolder.digital(name)) {
                // A photo that does not open must not hold up the others.
                guard let copy = try? DigitalPhoto.jpeg(from: folder.read(photo)) else { continue }
                try folder.saveDigital(copy, as: name)
            }
            copies.append(Copy(name: name, path: SessionFolder.digital(name)))
        }
        if withGIF, try makeGIF(of: copies, in: folder) {
            copies.append(Copy(name: gif, path: SessionFolder.digital(gif)))
        }
        if withFilm, await makeFilm(in: folder) {
            copies.append(Copy(name: film, path: SessionFolder.digital(film)))
        }
        return [Copy(name: SessionFolder.sheet, path: SessionFolder.sheet)] + copies
    }

    /// False when there is none.
    private static func makeGIF(of photos: [Copy], in folder: SessionFolder) throws -> Bool {
        if folder.has(SessionFolder.digital(gif)) { return true }
        let pictures = try photos.compactMap {
            PhotoReader.read(try folder.read($0.path), longestSide: MovingPhoto.longestSide)
        }
        guard let file = try? MovingPhoto.gif(of: pictures) else { return false }
        try folder.saveDigital(file, as: gif)
        return true
    }

    /// False when there is none.
    private static func makeFilm(in folder: SessionFolder) async -> Bool {
        if folder.has(SessionFolder.digital(film)) { return true }
        let pictures = folder.filmPictures()
        guard pictures.count >= FastFilm.fewestPictures else { return false }
        do {
            // One that was not finished before the Mac went down is in the way.
            try? FileManager.default.removeItem(at: folder.filmDraft)
            try await FastFilm.mp4(of: pictures, to: folder.filmDraft)
            try folder.keepFilm(as: film)
        } catch {
            return false
        }
        folder.removeFilmPictures()
        return true
    }
}
