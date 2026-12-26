import BoothCore
import SwiftUI

/// The beginning and the end of a visit, and everything that keeps it safe in between.
struct VisitTasks: ViewModifier {
    let studio: Studio

    private var flow: FlowModel { studio.flow }

    func body(content: Content) -> some View {
        content
            .onChange(of: flow.isFirst) { if flow.isFirst { studio.clear() } }
            .task {
                await studio.keeper?.findInterruptedVisit()
                await studio.runClock()
            }
            .task(id: flow.interrupted?.answer) { await studio.reopenVisit() }
            .task(id: flow.savedVisit) { await studio.keeper?.keep { studio.folder } }
            // Without this a visit that is not opened again would stay on disk.
            .task(id: flow.interrupted == nil) { await studio.keeper?.keep { studio.folder } }
    }
}
