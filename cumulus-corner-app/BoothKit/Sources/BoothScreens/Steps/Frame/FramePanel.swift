import BoothCore
import BoothDesign
import SwiftUI

struct FramePanel: View {
    let flow: FlowModel

    var body: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 16) {
            GridRow {
                ForEach(flow.layouts.prefix(2)) { tile($0) }
            }
            GridRow {
                EmptyTile(name: FrameText.frameLater, height: 200)
                EmptyTile(name: FrameText.frameLater, height: 200)
            }
        }
    }

    private func tile(_ layout: SheetLayout) -> some View {
        let isChosen = flow.layout == layout
        return Button { flow.chooseFrame(layout) } label: {
            VStack(spacing: 12) {
                EmptySheet(layout: layout).frame(height: 180)
                Text(layout.name.vi)
            }
            .frame(maxWidth: .infinity, minHeight: 260)
        }
        .buttonStyle(ChoiceStyle(isChosen: isChosen))
        .accessibilityAddTraits(isChosen ? .isSelected : [])
        .accessibilityIdentifier("frame-\(layout.id)")
    }
}
