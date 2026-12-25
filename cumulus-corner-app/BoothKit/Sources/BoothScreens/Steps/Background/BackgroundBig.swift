import BoothCore
import BoothDesign
import SwiftUI

struct BackgroundBig: View {
    let flow: FlowModel

    var body: some View {
        PictureBox(BackgroundText.bigBackground(flow.language), size: 36)
    }
}
