import BoothCore
import BoothDesign
import SwiftUI

/// The question after the app or the Mac went down in the middle of a visit. Nothing of the visit
/// is shown but what it was, because other people may stand here by now.
struct ResumePanel: View {
    let flow: FlowModel
    let visit: InterruptedVisit

    private var language: Language { visit.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 32) {
            Text(ResumeText.title(visit))
                .font(Theme.bold(40))
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("title")
            VStack(alignment: .leading, spacing: 16) {
                ForEach(ResumeText.facts(visit), id: \.self) { Text($0) }
            }
            .font(Theme.text(26))
            Spacer(minLength: 0)
            HStack(spacing: 16) {
                Button(ResumeText.finish(visit)) { flow.press(.answer(.finish)) }
                    .buttonStyle(BoothButtonStyle(fill: .white))
                    .accessibilityIdentifier("finish")
                Button(ResumeText.goOn(language)) { flow.press(.answer(.goOn)) }
                    .buttonStyle(BoothButtonStyle())
                    .accessibilityIdentifier("go-on")
            }
            .disabled(visit.answer != nil)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct ResumeBig: View {
    let visit: InterruptedVisit

    var body: some View {
        VStack(spacing: 28) {
            Text(ResumeText.title(visit)).font(Theme.bold(64))
            Text(ResumeText.usePanel(visit.language)).font(Theme.text(36))
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
