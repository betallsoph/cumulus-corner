import BoothDesign
import SwiftUI

struct TicketBig: View {
    var body: some View {
        VStack(spacing: 24) {
            Text(TicketText.booth).font(Theme.bold(120))
            Text(TicketText.bigTicket).font(Theme.text(44))
        }
    }
}
