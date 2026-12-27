import BoothLink
import BoothScreens
import CoreGraphics

extension PanelPictures {
    /// Of all pictures on the screens, those the panel shows.
    init(_ pictures: BoothPictures) {
        var images: [PictureName: CGImage] = [:]
        for (index, photo) in pictures.photos.enumerated() { images[.photo(index + 1)] = photo }
        for (id, scene) in pictures.scenes { images[.scene(id)] = scene }
        for (id, character) in pictures.characters { images[.character(id)] = character }
        for (id, code) in pictures.payCodes { images[.payCode(id)] = code }
        self.init(images)
    }
}
