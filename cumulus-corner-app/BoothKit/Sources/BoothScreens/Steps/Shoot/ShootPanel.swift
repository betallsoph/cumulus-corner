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
                Text(ShootText.shoot).font(Theme.bold(48)).frame(maxWidth: .infinity, minHeight: 200)
            }
            .buttonStyle(BoothButtonStyle())
            .disabled(!shoot.canPress || pictures.hasCameraProblem)
            .accessibilityIdentifier("shoot")

            Text(shoot.hasFailed ? ShootText.failed : ShootText.shotCount(shoot.count))
                .font(Theme.bold(28))
                .accessibilityIdentifier("shot-count")
            if shoot.count < flow.photoCount { Text(ShootText.atLeast(flow.photoCount)) }

            Grid(horizontalSpacing: 12, verticalSpacing: 12) {
                ForEach(0..<2, id: \.self) { row in
                    GridRow {
                        ForEach(1..<5, id: \.self) { column in
                            PhotoTile(photo: pictures.photo(row * 4 + column)).frame(height: 96)
                        }
                    }
                }
            }
        }
    }
}
