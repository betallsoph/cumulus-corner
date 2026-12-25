import BoothCore
import BoothDesign
import SwiftUI

/// The sheet exactly as it will be printed. It fills up while the customers pick. While they buy
/// more photos, the prices and the QR code.
struct SelectBig: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private var reshoot: ReshootChoice { flow.choices.reshoot }

    var body: some View {
        if flow.isBuyingReshoot {
            PayBig(
                flow: flow, pictures: pictures,
                lines: reshoot.offers.map {
                    .init(name: SelectText.offer($0, flow.language), count: $0 == reshoot.wanted ? 1 : 0)
                },
                totalVnd: reshoot.wanted?.priceVnd ?? 0, payment: reshoot.payment)
        } else {
            sheet
        }
    }

    private var sheet: some View {
        ZStack {
            Theme.zinc100
            if let sheet = pictures.sheet {
                Image(decorative: sheet, scale: 1)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .border(.black, width: Theme.border)
                    .padding(24)
                    .accessibilityElement()
                    .accessibilityIdentifier("sheet")
            }
        }
    }
}
