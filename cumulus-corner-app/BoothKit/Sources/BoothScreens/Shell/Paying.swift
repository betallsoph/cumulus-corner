import BoothCore
import BoothDesign
import SwiftUI

/// The two ways to pay for something in the booth.
struct PayWayButtons: View {
    let flow: FlowModel
    let payment: Payment

    var body: some View {
        HStack(spacing: 12) {
            ChoiceButton(
                name: CommonText.payAtCounter(flow.language), isChosen: payment.way == .counter
            ) {
                flow.press(.pay(.counter))
            }
            .accessibilityIdentifier("pay-counter")
            ChoiceButton(name: CommonText.payByQr(flow.language), isChosen: payment.way == .qr) {
                flow.press(.pay(.qr))
            }
            .accessibilityIdentifier("pay-qr")
        }
    }
}

/// How to pay for an order the server has.
struct PayBill: View {
    let flow: FlowModel
    let bill: Payment.Bill
    let code: CGImage?
    /// What happens once it is paid.
    let hint: String

    private var language: Language { flow.language }

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(CommonText.money(bill.totalVnd)).font(Theme.bold(48))
            Text(hint).font(Theme.bold(24))
            if let code { CodeView(code: code).frame(width: 220, height: 220) }
            if let note = bill.transferNote { Text(CommonText.transferNote(note, language)) }
            Button(CommonText.changeOrder(language)) { flow.press(.changeOrder) }
                .buttonStyle(BoothButtonStyle(fill: .white))
        }
    }
}

/// The big screen while something is chosen and paid for.
struct PayBig: View {
    struct Line {
        var name: String
        var count: Int
    }

    let flow: FlowModel
    let pictures: BoothPictures
    let lines: [Line]
    let totalVnd: Int
    let payment: Payment

    private var language: Language { flow.language }

    var body: some View {
        HStack(spacing: 64) {
            VStack(alignment: .leading, spacing: 28) {
                ForEach(lines, id: \.name) { line($0.name, "x \($0.count)") }
                Rectangle().fill(.black).frame(height: 2)
                line(CommonText.total(language), CommonText.money(totalVnd)).font(Theme.bold(44))
                if let message { Text(message) }
            }
            .font(Theme.text(32))
            if case .waiting(let bill) = payment.order, let code = pictures.payCodes[bill.orderID] {
                CodeView(code: code).frame(width: 440, height: 440)
            } else if flow.ticket == nil && payment.way == .qr {
                PictureBox(CommonText.bigQr(language), size: 28).frame(width: 320, height: 320)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var message: String? {
        switch payment.order {
        case .waiting(let bill):
            if let note = bill.transferNote { return CommonText.transferNote(note, language) }
            return CommonText.payAtCounter(language)
        case .paid: return CommonText.paid(language)
        default: return payment.way == .counter ? CommonText.payAtCounter(language) : nil
        }
    }

    private func line(_ name: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(name)
            Spacer(minLength: 24)
            Text(value).fixedSize()
        }
    }
}
