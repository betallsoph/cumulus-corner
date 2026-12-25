import BoothCore
import BoothDesign
import SwiftUI

struct AddonsBig: View {
    let flow: FlowModel

    var body: some View {
        HStack(spacing: 64) {
            VStack(alignment: .leading, spacing: 28) {
                line(AddonsText.extraPrint, "x \(flow.choices.addons.extraPrints)")
                line(AddonsText.digital, "x \(flow.choices.addons.wantsDigital ? 1 : 0)")
                Rectangle().fill(.black).frame(height: 2)
                line(AddonsText.total, CommonText.money(flow.choices.addons.totalVnd)).font(Theme.bold(44))
                if flow.choices.addons.payWay == .counter { Text(AddonsText.payAtCounter) }
            }
            .font(Theme.text(32))
            if flow.choices.addons.payWay == .qr {
                PictureBox(AddonsText.bigQr, size: 28).frame(width: 320, height: 320)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func line(_ name: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(name)
            Spacer(minLength: 24)
            Text(value).fixedSize()
        }
    }
}
