import BoothCore
import BoothDesign
import SwiftUI

struct BackgroundPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private static let columns = Array(repeating: GridItem(.flexible(), spacing: 16), count: 3)

    var body: some View {
        VStack(spacing: 16) {
            ScrollView {
                LazyVGrid(columns: Self.columns, spacing: 16) {
                    tile(nil, name: BackgroundText.ownBackdrop(flow.language))
                    ForEach(flow.scenes) { tile($0.id, name: flow.language.pick($0.vi, $0.en)) }
                }
                // Room for the black edge and shadow of the tiles.
                .padding(3)
            }
            // A Mac without scenes cannot do this either.
            if flow.has(.smoothSkin) && !flow.scenes.isEmpty {
                ChoiceButton(
                    name: flow.smoothsSkin
                        ? BackgroundText.skinIsSmooth(flow.language)
                        : BackgroundText.smoothSkin(flow.language),
                    isChosen: flow.smoothsSkin
                ) {
                    flow.choices.background.smoothsSkin.toggle()
                }
                .accessibilityIdentifier("smooth-skin")
            }
        }
    }

    private func tile(_ id: String?, name: String) -> some View {
        let isChosen = flow.scene?.id == id
        return Button { flow.choices.background.sceneID = id } label: {
            VStack(spacing: 10) {
                picture(of: id)
                    .frame(maxWidth: .infinity)
                    .frame(height: 110)
                    .clipShape(.rect(cornerRadius: Theme.buttonRadius))
                Text(name).lineLimit(2, reservesSpace: true)
            }
            .padding(.vertical, 12)
        }
        .buttonStyle(ChoiceStyle(isChosen: isChosen))
        .accessibilityAddTraits(isChosen ? .isSelected : [])
        .accessibilityIdentifier("scene-\(id ?? "none")")
    }

    @ViewBuilder private func picture(of id: String?) -> some View {
        if let picture = id.flatMap({ pictures.scenes[$0] }) {
            // The picture takes no part in the layout, so a long one is cut and not squeezed.
            Color.clear.overlay {
                Image(decorative: picture, scale: 1).resizable().scaledToFill()
            }
        } else {
            Theme.zinc200
        }
    }
}
