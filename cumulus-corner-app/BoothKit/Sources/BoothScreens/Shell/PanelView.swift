import BoothCore
import BoothDesign
import SwiftUI

/// The panel inside the booth: the current screen on the left, its notes on the right.
public struct PanelView: View {
    public static let size = CGSize(width: 1024, height: 768)

    private let flow: FlowModel

    public init(flow: FlowModel) {
        self.flow = flow
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(StepCatalog.title(flow.step))
                .font(Theme.bold(40))
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("title")
            HStack(alignment: .top, spacing: 24) {
                StepCatalog.panel(flow).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                VStack(spacing: 16) {
                    ForEach(StepCatalog.notes(flow.step), id: \.body) { PlaceholderNote($0) }
                }
                .frame(width: 340)
            }
            HStack(spacing: 16) {
                if flow.step.previous != nil {
                    Button(CommonText.back) { flow.goBack() }
                        .buttonStyle(BoothButtonStyle(fill: .white))
                        .accessibilityIdentifier("back")
                }
                Button(flow.step.next == nil ? CommonText.restart : CommonText.next) {
                    flow.goForward()
                }
                .buttonStyle(BoothButtonStyle())
                .disabled(!flow.canContinue)
                .accessibilityIdentifier("next")
            }
        }
        .font(Theme.text())
        .foregroundStyle(.black)
        .padding(28)
        .frame(width: Self.size.width, height: Self.size.height)
        .background(.white)
    }
}
