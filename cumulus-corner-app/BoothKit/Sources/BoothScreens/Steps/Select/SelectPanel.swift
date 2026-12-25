import BoothCore
import BoothDesign
import SwiftUI

struct SelectPanel: View {
    let flow: FlowModel

    var body: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 16) {
            ForEach(0..<2, id: \.self) { row in
                GridRow {
                    ForEach(1..<5, id: \.self) { column in photo(row * 4 + column) }
                }
            }
        }
    }

    private func photo(_ number: Int) -> some View {
        let isPicked = flow.choices.select.numbers.contains(number)
        return Button { flow.choices.select.toggle(number) } label: {
            Text("\(number)").font(Theme.bold(32)).frame(maxWidth: .infinity, minHeight: 170)
        }
        .buttonStyle(PhotoStyle(isPicked: isPicked))
        .accessibilityAddTraits(isPicked ? .isSelected : [])
    }
}

private struct PhotoStyle: ButtonStyle {
    var isPicked: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .modifier(
                Boxed(
                    fill: isPicked ? Theme.blue200 : Theme.zinc200, radius: Theme.cardRadius,
                    isPressed: isPicked || configuration.isPressed)
            )
            .contentShape(.rect)
    }
}
