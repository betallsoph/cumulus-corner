import BoothCore
import BoothDesign
import SwiftUI

struct AddonsPanel: View {
    @Bindable var flow: FlowModel

    var body: some View {
        VStack(spacing: 16) {
            VStack(alignment: .leading, spacing: 12) {
                Text(AddonsText.extraPrint).font(Theme.bold())
                HStack(spacing: 12) {
                    Button(AddonsText.minus) { flow.choices.addons.changeExtraPrints(by: -1) }
                    Text("\(flow.choices.addons.extraPrints)").font(Theme.bold(28)).frame(width: 80)
                    Button(AddonsText.plus) { flow.choices.addons.changeExtraPrints(by: 1) }
                }
                .buttonStyle(BoothButtonStyle(fill: .white))
            }
            .padding(16)
            .boxed()
            VStack(alignment: .leading, spacing: 12) {
                Text(AddonsText.digital).font(Theme.bold())
                HStack(spacing: 12) {
                    ChoiceButton(name: AddonsText.on, isChosen: flow.choices.addons.wantsDigital) {
                        flow.choices.addons.wantsDigital = true
                    }
                    ChoiceButton(name: AddonsText.off, isChosen: !flow.choices.addons.wantsDigital) {
                        flow.choices.addons.wantsDigital = false
                    }
                }
            }
            .padding(16)
            .boxed()
            HStack {
                Text(AddonsText.total)
                Spacer()
                Text(CommonText.money(flow.choices.addons.totalVnd))
            }
            .font(Theme.bold(28))
            HStack(spacing: 12) {
                ChoiceButton(name: AddonsText.payAtCounter, isChosen: flow.choices.addons.payWay == .counter) {
                    flow.choices.addons.payWay = .counter
                }
                ChoiceButton(name: AddonsText.payByQr, isChosen: flow.choices.addons.payWay == .qr) {
                    flow.choices.addons.payWay = .qr
                }
            }
        }
    }
}
