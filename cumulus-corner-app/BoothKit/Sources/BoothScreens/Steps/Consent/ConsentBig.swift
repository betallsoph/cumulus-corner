import BoothCore
import BoothDesign
import SwiftUI

struct ConsentBig: View {
    let flow: FlowModel

    var body: some View {
        PictureBox(ConsentText.bigConsent(flow.language), size: 36)
    }
}
