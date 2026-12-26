import BoothCore
import BoothDesign
import SwiftUI

/// The mirror in the shape of the printed photo, with a message on top when there is one.
struct MirrorBox: View {
    struct Message {
        var text: String
        var size: CGFloat
        var identifier: String
        var alignment = Alignment.center
    }

    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView
    /// Lies over the mirror for the customers to copy.
    var pose: Pose?
    var message: Message?

    var body: some View {
        mirror
            .aspectRatio(flow.layout?.photoShape ?? 4.0 / 3, contentMode: .fit)
            .overlay {
                if let pose {
                    PoseFigure(
                        pose: pose, place: flow.character == nil ? .middle : .nextToCharacter,
                        isCopied: flow.isPoseCopied)
                }
            }
            .overlay(alignment: shownMessage?.alignment ?? .center) {
                if let message = shownMessage {
                    Text(message.text)
                        .font(Theme.bold(message.size))
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 40)
                        .padding(.vertical, 20)
                        .boxed()
                        .padding(16)
                        .accessibilityIdentifier(message.identifier)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var shownMessage: Message? { pictures.hasCameraProblem ? cameraProblem : message }

    private var cameraProblem: Message {
        Message(
            text: CommonText.cameraProblem(flow.language), size: 36, identifier: "camera-problem")
    }
}
