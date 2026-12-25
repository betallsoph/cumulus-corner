import BoothCore
import SwiftUI

struct AddonsBig: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private var addons: AddonChoice { flow.choices.addons }

    var body: some View {
        PayBig(
            flow: flow, pictures: pictures, lines: lines, totalVnd: addons.totalVnd,
            payment: addons.payment)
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
