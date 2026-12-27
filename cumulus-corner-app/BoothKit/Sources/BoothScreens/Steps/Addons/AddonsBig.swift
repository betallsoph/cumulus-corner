import BoothCore
import SwiftUI

struct AddonsBig: View {
    let flow: FlowModel

    private var addons: AddonChoice { flow.choices.addons }

    var body: some View {
        PayBig(
            flow: flow, lines: lines, totalVnd: addons.totalVnd, isPaid: addons.payment.isPaid)
    }

    private var lines: [PayBig.Line] {
        var lines: [PayBig.Line] = []
        if let vnd = addons.prices?.extraPrintVnd {
            lines.append(.init(name: AddonsText.each(vnd, flow.language), count: addons.extraPrints))
        }
        if let vnd = addons.prices?.digitalVnd {
            lines.append(
                .init(name: AddonsText.once(vnd, flow.language), count: addons.wantsDigital ? 1 : 0))
        }
        return lines
    }
}
