import BoothCore
import BoothDesign
import SwiftUI

struct CharacterBig: View {
    let flow: FlowModel

    var body: some View {
        PictureBox(CharacterText.bigCharacter(flow.language), size: 36)
    }
}
