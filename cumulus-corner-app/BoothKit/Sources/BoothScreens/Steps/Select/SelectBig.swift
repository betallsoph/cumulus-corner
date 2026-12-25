import BoothCore
import BoothDesign
import SwiftUI

/// A gray sheet with empty places; the first chosen photos fill them in order.
struct SelectBig: View {
    let flow: FlowModel

    private var picked: [Int] { flow.choices.select.numbers }

    var body: some View {
        HStack(spacing: 64) {
            Grid(horizontalSpacing: 16, verticalSpacing: 16) {
                GridRow { slot(0); slot(1) }
                GridRow { slot(2); slot(3) }
            }
            .padding(24)
            .frame(width: 400, height: 600)
            .background(Theme.zinc200)
            Text(SelectText.picked(picked))
                .font(Theme.bold(40))
                .frame(width: 480, alignment: .leading)
        }
    }

    private func slot(_ index: Int) -> some View {
        Text(index < picked.count ? "\(picked[index])" : " ")
            .font(Theme.bold(64))
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(.white)
    }
}
