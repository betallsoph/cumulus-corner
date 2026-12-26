import BoothCore
import BoothDesign
import SwiftUI

struct AddonsPanel: View {
    @Bindable var flow: FlowModel
    let pictures: BoothPictures

    private var addons: AddonChoice { flow.choices.addons }
    private var language: Language { flow.language }

    var body: some View {
        switch addons.payment.order {
        case .choosing, .failed, .ended:
            switch addons.offer {
            case .asking: message(AddonsText.askingPrices(language))
            case .closed: message(AddonsText.closed(language))
            case .open(let prices): AddonsChooser(flow: flow, prices: prices)
            }
        case .asking: message(CommonText.ordering(language))
        case .waiting(let bill):
            // The customers may walk on: the app keeps asking.
            PayBill(
                payment: $flow.choices.addons.payment, bill: bill,
                code: pictures.payCodes[bill.orderID],
                hint: bill.way == .qr ? AddonsText.payNow(language) : AddonsText.payLater(language),
                language: language)
        case .paid: message(CommonText.paid(language))
        }
    }

    private func message(_ text: String) -> some View {
        Text(text)
            .font(Theme.bold(28))
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityIdentifier("addons-message")
    }
}

/// What to buy and how to pay.
private struct AddonsChooser: View {
    @Bindable var flow: FlowModel
    let prices: AddonPrices

    private var language: Language { flow.language }

    var body: some View {
        VStack(spacing: 16) {
            if let vnd = prices.extraPrintVnd {
                box(AddonsText.each(vnd, language)) {
                    Button(AddonsText.minus(language)) { flow.choices.addons.changeExtraPrints(by: -1) }
                    Text("\(flow.choices.addons.extraPrints)").font(Theme.bold(28)).frame(width: 80)
                    Button(AddonsText.plus(language)) { flow.choices.addons.changeExtraPrints(by: 1) }
                }
                .buttonStyle(BoothButtonStyle(fill: .white))
            }
            if let vnd = prices.digitalVnd {
                box(AddonsText.once(vnd, language)) {
                    ChoiceButton(name: AddonsText.on(language), isChosen: flow.choices.addons.wantsDigital) {
                        flow.choices.addons.wantsDigital = true
                    }
                    ChoiceButton(name: AddonsText.off(language), isChosen: !flow.choices.addons.wantsDigital) {
                        flow.choices.addons.wantsDigital = false
                    }
                }
            }
            HStack {
                Text(CommonText.total(language))
                Spacer()
                Text(CommonText.money(flow.choices.addons.totalVnd))
            }
            .font(Theme.bold(28))
            PayWayButtons(payment: $flow.choices.addons.payment, language: language)
            if flow.ticket != nil && flow.choices.addons.totalVnd > 0 {
                Button(AddonsText.nothing(language)) { flow.choices.addons.chooseNothing() }
                    .buttonStyle(BoothButtonStyle(fill: .white))
            }
            if let problem {
                Text(problem).font(Theme.bold()).frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    private var problem: String? {
        switch flow.choices.addons.payment.order {
        case .failed: AddonsText.failed(language)
        case .ended: CommonText.orderEnded(language)
        default: nil
        }
    }

    private func box<Buttons: View>(
        _ name: String, @ViewBuilder buttons: () -> Buttons
    ) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(name).font(Theme.bold())
            HStack(spacing: 12) { buttons() }
        }
        .padding(16)
        .boxed()
    }
}
