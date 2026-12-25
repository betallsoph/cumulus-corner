import BoothDesign
import SwiftUI

/// One taken photo, or an empty gray place.
struct PhotoTile: View {
    let photo: CGImage?

    var body: some View {
        Theme.zinc200
            .overlay {
                if let photo {
                    Image(decorative: photo, scale: 1).resizable().scaledToFill()
                }
            }
            .clipped()
    }
}
