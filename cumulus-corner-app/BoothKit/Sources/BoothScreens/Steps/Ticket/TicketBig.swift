import BoothCore
import BoothDesign
import SwiftUI

struct TicketBig: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 24) {
            Text(flow.booth.name(in: .vi)).font(Theme.bold(120))
            Text(TicketText.bigTicket).font(Theme.text(44))
        }
    }
}
