import BoothCore
import BoothDesign
import SwiftUI

/// The mirror with the countdown on top, and the pose to copy when there is one.
struct ShootBig: View {
    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView

    var body: some View {
        MirrorBox(
            flow: flow, pictures: pictures, mirror: mirror, pose: flow.pose, message: countdown
        )
        .overlay(alignment: .bottom) {
            if let score = flow.poseScore {
                Text(
                    flow.isPoseCopied
                        ? CharacterText.hold(flow.language)
                        : CharacterText.copied(score, flow.language)
                )
                .font(Theme.bold(36))
                .padding(.horizontal, 24)
                .padding(.vertical, 8)
                .boxed(flow.isPoseCopied ? Theme.blue200 : .white)
                .padding(16)
                .accessibilityIdentifier("pose-score")
            }
        }
    }

    private var countdown: MirrorBox.Message? {
        guard case .counting(let seconds) = flow.choices.shoot.phase else { return nil }
        // The figure has to be seen, so the number makes room for it.
        return MirrorBox.Message(
            text: "\(seconds)", size: flow.pose == nil ? 160 : 72, identifier: "countdown",
            alignment: flow.pose == nil ? .center : .topTrailing)
    }
}
