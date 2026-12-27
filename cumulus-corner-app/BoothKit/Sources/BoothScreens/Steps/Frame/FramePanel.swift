import BoothCore
import BoothDesign
import SwiftUI

struct FramePanel: View {
    let flow: FlowModel

    var body: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 16) {
            GridRow {
                ForEach(flow.frames.prefix(2)) { tile($0) }
            }
            GridRow {
                EmptyTile(name: FrameText.frameLater(flow.language), height: 200)
                EmptyTile(name: FrameText.frameLater(flow.language), height: 200)
            }
        }
    }

    private func tile(_ layout: SheetLayout) -> some View {
        let isChosen = flow.layout == layout
        return Button { flow.press(.chooseFrame(layout.id)) } label: {
            VStack(spacing: 12) {
                EmptySheet(layout: layout).frame(height: 180)
                Text(flow.language.pick(layout.name.vi, layout.name.en))
            }
            .frame(maxWidth: .infinity, minHeight: 260)
        }
        .buttonStyle(ChoiceStyle(isChosen: isChosen))
        .accessibilityAddTraits(isChosen ? .isSelected : [])
        .accessibilityIdentifier("frame-\(layout.id)")
    }
}
