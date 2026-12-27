import BoothCore
import BoothDesign
import SwiftUI

/// More photos for money: how many. Once the order is at the counter the customers leave.
struct ReshootPanel: View {
    let flow: FlowModel

    private var reshoot: ReshootChoice { flow.choices.reshoot }
    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            if reshoot.order == .asking {
                Text(CommonText.ordering(language)).font(Theme.bold(28))
            } else {
                offers
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var offers: some View {
        Text(SelectText.reshoot(language)).font(Theme.bold(28))
        Text(SelectText.photosStay(language))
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
        // Nobody should pay for what the package still gives.
        if flow.canShootMore { Text(SelectText.packageHasMore(language)) }
        if reshoot.order == .failed {
            Text(SelectText.reshootFailed(language)).font(Theme.bold())
        }
    }
}
