import BoothCore
import BoothDesign
import SwiftUI

struct ShootPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private var shoot: Shooting { flow.choices.shoot }

    var body: some View {
        VStack(spacing: 24) {
            Text(isDone ? ShootText.allTaken(flow.language) : ShootText.byItself(flow.language))
                .font(Theme.bold(36))
                .fixedSize(horizontal: false, vertical: true)
                .padding(24)
                .frame(maxWidth: .infinity, minHeight: 160)
                .boxed()

            Text(shotCount)
                .font(Theme.bold(28))
                .accessibilityIdentifier("shot-count")
            if shoot.hasFailed {
                Text(ShootText.failed(flow.language)).accessibilityIdentifier("shot-failed")
            }
            if flow.has(.video) {
                Text(ShootText.isFilming(flow.language)).accessibilityIdentifier("is-filming")
            }
            if mayLeaveEarly {
                Text(ShootText.mayLeave(after: flow.photoCount, flow.language))
                    .fixedSize(horizontal: false, vertical: true)
            }

            PhotoGrid(count: shoot.count, spacing: 12) { number in
                PhotoTile(photo: pictures.photo(number), shape: flow.photoShape)
                    .frame(maxWidth: .infinity, minHeight: 96, maxHeight: 96)
            }
        }
        .multilineTextAlignment(.center)
    }

    /// Only for customers who came back from choosing.
    private var isDone: Bool { !shoot.isBusy && !flow.hasNextShot }

    private var mayLeaveEarly: Bool {
        shoot.extraLeft == 0 && !isDone && (shoot.allowed ?? .max) > flow.photoCount
    }

    private var shotCount: String {
        shoot.extraLeft > 0
            ? ShootText.reshoot(shoot.extraLeft, flow.language)
            : ShootText.shotCount(shoot.count, of: shoot.allowed, flow.language)
    }
}
