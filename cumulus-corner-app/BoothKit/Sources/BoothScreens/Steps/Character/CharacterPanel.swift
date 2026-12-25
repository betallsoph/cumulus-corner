import BoothCore
import BoothDesign
import SwiftUI

struct CharacterPanel: View {
    let flow: FlowModel

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            row(CharacterText.characters(flow.language))
            row(CharacterText.poses(flow.language)).padding(.top, 12)
        }
    }

    @ViewBuilder private func row(_ name: String) -> some View {
        Text(name).font(Theme.bold(24))
        HStack(spacing: 16) {
            ForEach(0..<4, id: \.self) { _ in EmptyTile(height: 150) }
        }
    }
}
