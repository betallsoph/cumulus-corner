import BoothCore
import BoothDesign
import SwiftUI

struct DoneBig: View {
    let flow: FlowModel
    let pictures: BoothPictures

    var body: some View {
        HStack(spacing: 64) {
            VStack(spacing: 32) {
                Text(DoneText.title(flow.language))
                    .font(Theme.bold(pictures.downloadCode == nil ? 64 : 48))
                if let vnd = flow.unpaidVnd {
                    Text(DoneText.unpaid(vnd, flow.language)).font(Theme.bold(32))
                }
                if flow.owedReshoot != nil {
                    Text(DoneText.printedOncePaid(flow.language)).font(Theme.text(28))
                }
            }
            .multilineTextAlignment(.center)
            if let code = pictures.downloadCode {
                VStack(spacing: 20) {
                    CodeView(code: code)
                        .frame(width: 460, height: 460)
                        .accessibilityElement()
                        .accessibilityIdentifier("download-code")
                    Text(DoneText.scan(flow.language))
                        .font(Theme.bold(28))
                        .multilineTextAlignment(.center)
                }
                .frame(width: 520)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
