import BoothCore
import SwiftUI

/// Everything the shop server is asked while the windows are open. Without a server nothing here
/// does anything.
struct ShopTasks: ViewModifier {
    let studio: Studio

    private var flow: FlowModel { studio.flow }
    private var shop: ShopLink? { studio.shop }

    func body(content: Content) -> some View {
        content
            .task(id: flow.choices.ticket.check == .asking) { await shop?.checkTicket() }
            .task(id: flow.choices.ticket.isLocked) { await shop?.waitForUnlock() }
            .task(id: flow.interrupted == nil) { await shop?.watchInterruptedVisit() }
            .task(id: flow.step) { await shop?.readPrices() }
            .task(id: flow.choices.reshoot.order == .asking) {
                await shop?.placeReshoot(in: studio.folder)
            }
            .task(id: flow.choices.addons.payment.order == .asking) {
                await shop?.placeOrder(in: studio.folder)
            }
            .task { await studio.finishAwayVisits() }
            .onChange(of: flow.choices.select.isConfirmed) { studio.printSheet() }
            // The last screen has no way back, so the visit cannot change any more.
            .onChange(of: flow.isLast) { if flow.isLast { shop?.sender.closeVisit() } }
    }
}
