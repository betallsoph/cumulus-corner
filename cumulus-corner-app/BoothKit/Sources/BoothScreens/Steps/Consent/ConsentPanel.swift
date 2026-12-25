import BoothCore
import BoothDesign
import SwiftUI

struct ConsentPanel: View {
    @Bindable var flow: FlowModel

    var body: some View {
        VStack(spacing: 20) {
            row(ConsentText.tv, answer: $flow.choices.consent.allowsTv)
            row(ConsentText.mosaic, answer: $flow.choices.consent.allowsMosaic)
        }
    }

    private func row(_ question: String, answer: Binding<Bool?>) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(question).font(Theme.bold(24))
            HStack(spacing: 12) {
                ChoiceButton(name: ConsentText.yes, isChosen: answer.wrappedValue == true) {
                    answer.wrappedValue = true
                }
                ChoiceButton(name: ConsentText.no, isChosen: answer.wrappedValue == false) {
                    answer.wrappedValue = false
                }
            }
        }
        .padding(16)
        .boxed()
    }
}
