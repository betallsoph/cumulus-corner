import BoothDesign
import SwiftUI

/// One taken photo, or an empty gray place, in the shape it will be printed: the sheet cuts the photo
/// in the middle in the same way.
struct PhotoTile: View {
    let photo: CGImage?
    /// Width divided by height.
    let shape: Double

    var body: some View {
        Theme.zinc200
            .overlay {
                if let photo {
                    Image(decorative: photo, scale: 1).resizable().scaledToFill()
                }
            }
            .clipped()
            .aspectRatio(shape, contentMode: .fit)
    }
}
