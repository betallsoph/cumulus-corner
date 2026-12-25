import BoothCore
import BoothDesign
import SwiftUI

struct BackgroundPanel: View {
    let flow: FlowModel

    var body: some View {
        HStack(spacing: 16) {
            ForEach(Array(BackgroundText.backgrounds(flow.language).enumerated()), id: \.offset) { index, name in
                TileButton(name: name, isChosen: flow.choices.background.tile == index, height: 220) {
                    flow.choices.background.tile = index
                }
            }
        }
    }
}
