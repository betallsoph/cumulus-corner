import BoothCore
import BoothDesign
import SwiftUI

/// The last thing customers see before they go to the counter to pay for more photos. The next ones
/// may come in right after them, so nothing of their visit is shown.
struct AwayPanel: View {
    let flow: FlowModel
    let notice: AwayNotice

    var body: some View {
        VStack(alignment: .leading, spacing: 32) {
            Text(AwayText.title(notice))
                .font(Theme.bold(40))
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("title")
            VStack(alignment: .leading, spacing: 16) {
                ForEach(AwayText.facts(notice.language), id: \.self) { Text($0) }
            }
            .font(Theme.text(26))
            Spacer(minLength: 0)
            Button(AwayText.close(notice.language)) { flow.press(.closeNotice) }
                .buttonStyle(BoothButtonStyle())
                .accessibilityIdentifier("close-notice")
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct AwayBig: View {
    let notice: AwayNotice

    var body: some View {
        VStack(spacing: 28) {
            Text(AwayText.title(notice)).font(Theme.bold(64))
            Text(AwayText.comeBack(notice.language)).font(Theme.text(36))
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
