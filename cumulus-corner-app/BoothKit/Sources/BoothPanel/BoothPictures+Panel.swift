import BoothLink
import BoothScreens

extension BoothPictures {
    /// What came from the Mac, where the screens look for it.
    func show(_ received: PanelPictures) {
        (scenes, characters, photos) = ([:], [:], [])
        for (name, image) in received.images {
            switch name {
            case .photo: break
            case .scene(let id): scenes[id] = image
            case .character(let id): characters[id] = image
            }
        }
        // One after the other, up to the first that is still on its way.
        while let photo = received.images[.photo(photos.count + 1)] { photos.append(photo) }
    }
}
