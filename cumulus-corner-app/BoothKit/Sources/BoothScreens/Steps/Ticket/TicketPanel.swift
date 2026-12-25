import BoothCore
import BoothDesign
import SwiftUI

struct TicketPanel: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 20) {
            HStack(spacing: 10) {
                ForEach(0..<TicketEntry.codeLength, id: \.self) { index in
                    Text(index < flow.choices.ticket.digits.count ? String(Array(flow.choices.ticket.digits)[index]) : " ")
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
                    Button(TicketText.delete) { flow.choices.ticket.deleteDigit() }
                }
            }
            .buttonStyle(BoothButtonStyle(fill: .white))
            .frame(width: 434)
            VStack(spacing: 6) {
                ForEach(message, id: \.self) { Text($0) }
            }
            .font(Theme.bold())
            .multilineTextAlignment(.center)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("ticket-message")
        }
        .frame(maxWidth: .infinity)
    }

    private var message: [String] {
        flow.mode == .brokenSettings
            ? TicketText.closed : TicketText.message(flow.choices.ticket.check)
    }

    private func key(_ digit: Int) -> some View {
        Button("\(digit)") { flow.choices.ticket.type(digit) }.accessibilityIdentifier("key-\(digit)")
    }
}
