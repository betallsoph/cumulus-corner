import BoothDesign
import SwiftUI

struct FrameBig: View {
    var body: some View {
        // A sheet of paper with a thick white border around the picture.
        PictureBox(FrameText.bigFrame, size: 28)
            .padding(44)
            .frame(width: 400, height: 600)
            .boxed(radius: 0)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.zinc100)
    }
}
