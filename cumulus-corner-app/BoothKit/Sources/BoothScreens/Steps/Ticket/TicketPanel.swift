import BoothCore
import BoothDesign
import SwiftUI

struct TicketPanel: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 20) {
            HStack(spacing: 10) {
                ForEach(0..<FlowModel.codeLength, id: \.self) { index in
                    Text(index < flow.digits.count ? String(Array(flow.digits)[index]) : " ")
                        .font(Theme.bold(36))
                        .frame(width: 64, height: 76)
                        .boxed(radius: Theme.buttonRadius)
                }
            }
            Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                ForEach(0..<3, id: \.self) { row in
                    GridRow {
                        ForEach(1..<4, id: \.self) { column in key(row * 3 + column) }
                    }
                }
                GridRow {
                    Color.clear.frame(height: 1)
                    key(0)
                    Button(TicketText.delete) { flow.deleteDigit() }
                }
            }
            .buttonStyle(BoothButtonStyle(fill: .white))
            .frame(width: 434)
        }
        .frame(maxWidth: .infinity)
    }

    private func key(_ digit: Int) -> some View {
        Button("\(digit)") { flow.type(digit) }.accessibilityIdentifier("key-\(digit)")
    }
}
