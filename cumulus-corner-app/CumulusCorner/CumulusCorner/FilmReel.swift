import BoothSheets
import BoothStore
import CoreGraphics
import Foundation
import Synchronization

/// Keeps a picture every half second for the fast film. The mirror and the camera ask after each
/// of their pictures whether it is wanted.
nonisolated final class FilmReel: Sendable {
    /// Takes the picture away. It is made into an image only there, not in the mirror's time.
    typealias Keep = @Sendable (_ picture: @escaping @Sendable () throws -> CGImage) -> Void

    private nonisolated struct Roll {
        let folder: SessionFolder
        let shape: Double
        var count: Int
        var isBusy = false
        var next = ContinuousClock.now
    }

    private let roll = Mutex<Roll?>(nil)

    /// Goes on after the pictures that are there already, for customers who came back.
    func start(in folder: SessionFolder, shape: Double) {
        let count = folder.filmPictures().count
        roll.withLock { $0 = Roll(folder: folder, shape: shape, count: count) }
    }

    func stop() {
        roll.withLock { $0 = nil }
    }

    /// `nil` while it is too early for the next picture, or nobody films.
    func next() -> Keep? {
        roll.withLock { roll -> Keep? in
            guard var now = roll, !now.isBusy, now.next <= .now else { return nil }
            now.isBusy = true
            now.next = .now + FastFilm.pause
            roll = now
            let (folder, shape, number) = (now.folder, now.shape, now.count + 1)
            return { picture in
                Task.detached(priority: .utility) {
                    // A film can do without one picture.
                    let file = try? FastFilm.picture(picture(), shape: shape)
                    let isKept = file.map { (try? folder.saveFilmPicture($0, number: number)) != nil }
                    self.finish(number, in: folder, isKept: isKept == true)
                }
            }
        }
    }

    private func finish(_ number: Int, in folder: SessionFolder, isKept: Bool) {
        roll.withLock { roll in
            // Meanwhile it may be the film of other customers.
            guard roll?.folder == folder else { return }
            roll?.isBusy = false
            if isKept { roll?.count = number }
        }
    }
}
