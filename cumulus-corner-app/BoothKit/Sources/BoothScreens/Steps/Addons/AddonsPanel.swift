import BoothCore
import BoothDesign
import SwiftUI

struct AddonsPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private var addons: AddonChoice { flow.choices.addons }
    private var language: Language { flow.language }

    var body: some View {
        switch addons.order {
        case .choosing, .failed, .ended:
            switch addons.offer {
            case .asking: message(AddonsText.askingPrices(language))
            case .closed: message(AddonsText.closed(language))
            case .open(let prices): AddonsChooser(flow: flow, prices: prices)
            }
        case .asking: message(AddonsText.asking(language))
        case .waiting(let bill): AddonsBill(flow: flow, bill: bill, code: pictures.payCode)
        case .paid: message(AddonsText.paid(language))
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
                Text(AddonsText.total(language))
                Spacer()
                Text(CommonText.money(flow.choices.addons.totalVnd))
            }
            .font(Theme.bold(28))
            HStack(spacing: 12) {
                ChoiceButton(name: AddonsText.payAtCounter(language), isChosen: flow.choices.addons.payWay == .counter) {
                    flow.choices.addons.payWay = .counter
                }
                ChoiceButton(name: AddonsText.payByQr(language), isChosen: flow.choices.addons.payWay == .qr) {
                    flow.choices.addons.payWay = .qr
                }
            }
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
        switch flow.choices.addons.order {
        case .failed: AddonsText.failed(language)
        case .ended: AddonsText.ended(language)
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

/// How to pay for an order the server has. The customers may walk on: the app keeps asking.
private struct AddonsBill: View {
    let flow: FlowModel
    let bill: AddonChoice.Bill
    let code: CGImage?

    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(CommonText.money(bill.totalVnd)).font(Theme.bold(48))
            switch bill.payWay {
            case .counter:
                Text(AddonsText.payLater(language)).font(Theme.bold(24))
            case .qr:
                Text(AddonsText.payNow(language)).font(Theme.bold(24))
                if let code { CodeView(code: code).frame(width: 220, height: 220) }
                if let note = bill.transferNote { Text(AddonsText.note(note, language)) }
            }
            Button(AddonsText.changeMind(language)) { flow.choices.addons.changeMind() }
                .buttonStyle(BoothButtonStyle(fill: .white))
        }
    }
}
