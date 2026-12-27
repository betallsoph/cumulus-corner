import BoothCore
import BoothDesign
import SwiftUI

struct ConsentPanel: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 20) {
            row(ConsentText.tv(flow.language), answer: flow.choices.consent.allowsTv) {
                .allowTv($0)
            }
            row(ConsentText.mosaic(flow.language), answer: flow.choices.consent.allowsMosaic) {
                .allowMosaic($0)
            }
        }
    }

    private func row(
        _ question: String, answer: Bool?, command: @escaping (Bool) -> PanelCommand
    ) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(question).font(Theme.bold(24))
            HStack(spacing: 12) {
                ChoiceButton(name: ConsentText.yes(flow.language), isChosen: answer == true) {
                    flow.press(command(true))
                }
                ChoiceButton(name: ConsentText.no(flow.language), isChosen: answer == false) {
                    flow.press(command(false))
                }
            }
        }
        .padding(16)
        .boxed()
    }
}
