import BoothCore
import BoothDesign
import SwiftUI

struct AddonsBig: View {
    let flow: FlowModel
    let pictures: BoothPictures

    private var addons: AddonChoice { flow.choices.addons }
    private var language: Language { flow.language }

    var body: some View {
        HStack(spacing: 64) {
            VStack(alignment: .leading, spacing: 28) {
                if let vnd = addons.prices?.extraPrintVnd {
                    line(AddonsText.each(vnd, language), "x \(addons.extraPrints)")
                }
                if let vnd = addons.prices?.digitalVnd {
                    line(AddonsText.once(vnd, language), "x \(addons.wantsDigital ? 1 : 0)")
                }
                Rectangle().fill(.black).frame(height: 2)
                line(AddonsText.total(language), CommonText.money(addons.totalVnd)).font(Theme.bold(44))
                if let message { Text(message) }
            }
            .font(Theme.text(32))
            if case .waiting(let bill) = addons.order, bill.payWay == .qr, let code = pictures.payCode {
                CodeView(code: code).frame(width: 440, height: 440)
            } else if flow.ticket == nil && addons.payWay == .qr {
                PictureBox(AddonsText.bigQr(language), size: 28).frame(width: 320, height: 320)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var message: String? {
        switch addons.order {
        case .waiting(let bill):
            if let note = bill.transferNote { return AddonsText.note(note, language) }
            return AddonsText.payAtCounter(language)
        case .paid: return AddonsText.paid(language)
        default: return addons.payWay == .counter ? AddonsText.payAtCounter(language) : nil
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
