import BoothCore
import BoothDesign
import SwiftUI

struct FramePanel: View {
    let flow: FlowModel

    var body: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 16) {
            GridRow {
                TileButton(name: FrameText.thickFrame, isChosen: flow.frameTile == 0, height: 200) {
                    flow.frameTile = 0
                }
                EmptyTile(name: FrameText.frameLater, height: 200)
            }
            GridRow {
                EmptyTile(name: FrameText.frameLater, height: 200)
                EmptyTile(name: FrameText.frameLater, height: 200)
            }
        }
    }
}
