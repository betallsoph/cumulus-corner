import BoothLink
import SwiftUI

/// Everything that joins this Mac and the iPad inside the booth.
struct PanelTasks: ViewModifier {
    /// `nil` in tests.
    let panel: PanelHost?

    func body(content: Content) -> some View {
        content
            .task(id: panel?.pair?.id) { await panel?.listen() }
            .task(id: panel?.code) { await panel?.waitForPanel() }
            .task { await panel?.watch() }
    }
}
