import BoothCore
import BoothDesign
import SwiftUI

struct ShootPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private var shoot: Shooting { flow.choices.shoot }

    var body: some View {
        VStack(spacing: 24) {
            Button { flow.pressShoot() } label: {
                Text(ShootText.shoot(flow.language)).font(Theme.bold(48)).frame(maxWidth: .infinity, minHeight: 200)
            }
            .buttonStyle(BoothButtonStyle())
            .disabled(!shoot.canPress || pictures.hasCameraProblem)
            .accessibilityIdentifier("shoot")

            Text(shoot.hasFailed ? ShootText.failed(flow.language) : shotCount)
                .font(Theme.bold(28))
                .accessibilityIdentifier("shot-count")
            if shoot.count < flow.photoCount { Text(ShootText.atLeast(flow.photoCount, flow.language)) }

            PhotoGrid(count: shoot.count, spacing: 12) { number in
                PhotoTile(photo: pictures.photo(number)).frame(height: 96)
            }
        }
    }

    private var shotCount: String {
        shoot.extraLeft > 0
            ? ShootText.reshoot(shoot.extraLeft, flow.language)
            : ShootText.shotCount(shoot.count, of: shoot.allowed, flow.language)
    }
}
