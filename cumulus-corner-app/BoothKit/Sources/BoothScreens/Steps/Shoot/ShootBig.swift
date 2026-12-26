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
            flow: flow, pictures: pictures, mirror: mirror, pose: flow.pose,
            // Next to each other, or the score covers a hand that is up.
            messages: [score, countdown].compactMap(\.self),
            // The figure has to be seen, so the number makes room for it.
            alignment: flow.pose == nil ? .center : .topTrailing)
    }

    private var countdown: MirrorBox.Message? {
        guard case .counting(let seconds) = flow.choices.shoot.phase else { return nil }
        return MirrorBox.Message(
            text: "\(seconds)", size: flow.pose == nil ? 160 : 72, identifier: "countdown")
    }

    private var score: MirrorBox.Message? {
        guard let score = flow.poseScore else { return nil }
        return MirrorBox.Message(
            text: flow.isPoseCopied
                ? CharacterText.hold(flow.language) : CharacterText.copied(score, flow.language),
            size: 36, identifier: "pose-score", padding: 10,
            fill: flow.isPoseCopied ? Theme.blue200 : .white)
    }
}
