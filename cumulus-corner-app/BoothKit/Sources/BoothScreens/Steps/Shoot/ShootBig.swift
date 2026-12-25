import BoothCore
import BoothDesign
import SwiftUI

/// The mirror in the shape of the printed photo, with the countdown on top.
struct ShootBig: View {
    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView

    var body: some View {
        mirror
            .aspectRatio(flow.layout?.photoShape ?? 4.0 / 3, contentMode: .fit)
            .overlay {
                if pictures.hasCameraProblem {
                    message(ShootText.cameraProblem(flow.language), size: 36)
                } else if case .counting(let seconds) = flow.choices.shoot.phase {
                    message("\(seconds)", size: 160)
                        .accessibilityIdentifier("countdown")
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func message(_ text: String, size: CGFloat) -> some View {
        Text(text)
            .font(Theme.bold(size))
            .multilineTextAlignment(.center)
            .padding(.horizontal, 40)
            .padding(.vertical, 20)
            .boxed()
    }
}
