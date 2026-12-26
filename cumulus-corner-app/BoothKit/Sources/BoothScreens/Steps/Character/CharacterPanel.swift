import BoothCore
import BoothDesign
import SwiftUI

struct CharacterPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private static let columns = Array(repeating: GridItem(.flexible(), spacing: 16), count: 4)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if flow.has(.character) && !flow.characters.isEmpty {
                    Text(CharacterText.characters(flow.language)).font(Theme.bold(24))
                    LazyVGrid(columns: Self.columns, spacing: 16) {
                        character(nil, name: CharacterText.nobody(flow.language))
                        ForEach(flow.characters) {
                            character($0.id, name: flow.language.pick($0.vi, $0.en))
                        }
                    }
                    .padding(.bottom, 12)
                }
                if flow.has(.poseGame) {
                    Text(CharacterText.poses(flow.language)).font(Theme.bold(24))
                    Text(CharacterText.aboutPoses(flow.language))
                        .fixedSize(horizontal: false, vertical: true)
                    LazyVGrid(columns: Self.columns, spacing: 16) { ForEach(Pose.all, content: pose) }
                }
            }
            // Room for the black edge and shadow of the tiles.
            .padding(3)
        }
    }

    private func character(_ id: String?, name: String) -> some View {
        tile(name: name, isChosen: flow.character?.id == id, identifier: "character-\(id ?? "none")") {
            flow.choices.character.characterID = id
        } picture: {
            if let picture = id.flatMap({ pictures.characters[$0] }) {
                Image(decorative: picture, scale: 1).resizable().scaledToFit()
            } else {
                Color.clear
            }
        }
    }

    private func pose(_ pose: Pose) -> some View {
        tile(
            name: flow.language.pick(pose.vi, pose.en),
            isChosen: flow.choices.character.poseIDs.contains(pose.id),
            identifier: "pose-\(pose.id)"
        ) {
            flow.choices.character.togglePose(pose.id)
        } picture: {
            PoseFigure(pose: pose, place: .tile)
        }
    }

    private func tile(
        name: String, isChosen: Bool, identifier: String, action: @escaping () -> Void,
        @ViewBuilder picture: () -> some View
    ) -> some View {
        let picture = picture()
        return Button(action: action) {
            VStack(spacing: 10) {
                picture.frame(maxWidth: .infinity).frame(height: 110)
                Text(name).lineLimit(2, reservesSpace: true)
            }
            .padding(.vertical, 12)
        }
        .buttonStyle(ChoiceStyle(isChosen: isChosen))
        .accessibilityAddTraits(isChosen ? .isSelected : [])
        .accessibilityIdentifier(identifier)
    }
}
