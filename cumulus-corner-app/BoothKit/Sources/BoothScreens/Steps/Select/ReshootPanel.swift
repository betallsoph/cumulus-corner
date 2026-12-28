import BoothCore
import BoothDesign
import SwiftUI

/// More photos for money: how many, and when they are paid. "Back" leads to the photos again.
struct ReshootPanel: View {
    let flow: FlowModel

    private var reshoot: ReshootChoice { flow.choices.reshoot }
    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(SelectText.reshoot(language)).font(Theme.bold(28))
            HStack(spacing: 12) {
                ForEach(reshoot.offers) { offer in
                    ChoiceButton(
                        name: SelectText.offer(offer, language), isChosen: reshoot.wanted == offer
                    ) {
                        flow.press(.chooseReshoot(offer.id))
                    }
                    .accessibilityIdentifier("reshoot-\(offer.shots)")
                }
            }
            Text(SelectText.payLater(language)).font(Theme.bold())
            Text(SelectText.photosStay(language))
            // Nobody should pay for what the package still gives.
            if flow.canShootMore { Text(SelectText.packageHasMore(language)) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
