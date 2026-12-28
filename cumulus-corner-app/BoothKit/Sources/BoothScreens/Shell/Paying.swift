import BoothCore
import BoothDesign
import SwiftUI

/// An order that waits at the counter.
struct PayBill: View {
    let flow: FlowModel
    let bill: Payment.Bill
    /// Where to pay, and what happens then.
    let hint: String

    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(CommonText.money(bill.totalVnd)).font(Theme.bold(48))
            Text(hint).font(Theme.bold(24))
            Button(CommonText.changeOrder(language)) { flow.press(.changeOrder) }
                .buttonStyle(BoothButtonStyle(fill: .white))
        }
    }
}

/// The big screen while something is chosen and ordered.
struct PayBig: View {
    struct Line {
        var name: String
        var count: Int
    }

    let flow: FlowModel
    let lines: [Line]
    let totalVnd: Int
    let payment: Payment

    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 28) {
            ForEach(lines, id: \.name) { line($0.name, "x \($0.count)") }
            Rectangle().fill(.black).frame(height: 2)
            line(CommonText.total(language), CommonText.money(totalVnd)).font(Theme.bold(44))
            Text(payment.isPaid ? CommonText.paid(language) : CommonText.payAtCounter(language))
        }
        .font(Theme.text(32))
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func line(_ name: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(name)
            Spacer(minLength: 24)
            Text(value).fixedSize()
        }
    }
}
