import BoothCore
import BoothDesign
import SwiftUI

struct ShootPanel: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 24) {
            Button { flow.choices.shoot.shoot() } label: {
                Text(ShootText.shoot).font(Theme.bold(48)).frame(maxWidth: .infinity, minHeight: 240)
            }
            .buttonStyle(BoothButtonStyle())
            Text(ShootText.shotCount(flow.choices.shoot.count)).font(Theme.bold(28))
        }
    }
}
