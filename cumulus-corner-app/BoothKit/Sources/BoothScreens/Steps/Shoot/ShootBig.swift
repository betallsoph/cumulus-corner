import BoothCore
import SwiftUI

/// The mirror with the countdown on top.
struct ShootBig: View {
    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView

    var body: some View {
        MirrorBox(flow: flow, pictures: pictures, mirror: mirror, message: countdown)
    }

    private var countdown: MirrorBox.Message? {
        guard case .counting(let seconds) = flow.choices.shoot.phase else { return nil }
        return MirrorBox.Message(text: "\(seconds)", size: 160, identifier: "countdown")
    }
}
