import BoothCore
import BoothDesign
import SwiftUI

/// More photos for money: how many, how to pay, and waiting for it. "Back" leads to the photos
/// again, paid or not.
struct ReshootPanel: View {
    @Bindable var flow: FlowModel
    let pictures: BoothPictures

    private var reshoot: ReshootChoice { flow.choices.reshoot }
    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            switch reshoot.payment.order {
            case .choosing, .failed, .ended: offers
            case .asking: Text(CommonText.ordering(language)).font(Theme.bold(28))
            case .waiting(let bill):
                PayBill(
                    payment: $flow.choices.reshoot.payment, bill: bill,
                    code: pictures.payCodes[bill.orderID],
                    hint: bill.way == .qr ? SelectText.payNow(language) : SelectText.payAtCounter(language),
                    language: language)
            case .paid: Text(CommonText.paid(language)).font(Theme.bold(28))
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
                    flow.choices.reshoot.wanted = offer
                }
                .accessibilityIdentifier("reshoot-\(offer.shots)")
            }
        }
        PayWayButtons(payment: $flow.choices.reshoot.payment, language: language)
        // Nobody should pay for what the package still gives.
        if flow.choices.shoot.canPress { Text(SelectText.packageHasMore(language)) }
        if let problem { Text(problem).font(Theme.bold()) }
    }

    private var problem: String? {
        switch reshoot.payment.order {
        case .failed: SelectText.reshootFailed(language)
        case .ended: CommonText.orderEnded(language)
        default: nil
        }
    }
}
