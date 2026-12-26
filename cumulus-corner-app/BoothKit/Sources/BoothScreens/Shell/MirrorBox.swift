import BoothCore
import BoothDesign
import SwiftUI

/// The mirror in the shape of the printed photo, with messages on top when there are any.
struct MirrorBox: View {
    struct Message {
        var text: String
        var size: CGFloat
        var identifier: String
        /// Above and below the text, and twice as much next to it.
        var padding: CGFloat = 20
        var fill = Color.white
    }

    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView
    /// Lies over the mirror for the customers to copy.
    var pose: Pose?
    var messages: [Message] = []
    var alignment = Alignment.center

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
            .overlay(alignment: pictures.hasCameraProblem ? .center : alignment) {
                VStack(alignment: .trailing, spacing: 16) {
                    ForEach(shownMessages, id: \.identifier) { message in
                        Text(message.text)
                            .font(Theme.bold(message.size))
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 2 * message.padding)
                            .padding(.vertical, message.padding)
                            .boxed(message.fill)
                            .accessibilityIdentifier(message.identifier)
                    }
                }
                .padding(16)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var shownMessages: [Message] { pictures.hasCameraProblem ? [cameraProblem] : messages }

    private var cameraProblem: Message {
        Message(
            text: CommonText.cameraProblem(flow.language), size: 36, identifier: "camera-problem")
    }
}
