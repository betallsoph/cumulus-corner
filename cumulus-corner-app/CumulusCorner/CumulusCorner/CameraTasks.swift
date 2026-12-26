import SwiftUI

/// The camera, the scene behind the customers, the photos and the sheet.
struct CameraTasks: ViewModifier {
    let studio: Studio

    func body(content: Content) -> some View {
        content
            .task(id: studio.cameraNeed) {
                if studio.cameraNeed != nil { await studio.runCamera() }
            }
            .task(id: studio.mirrorNeed) { await studio.runScene() }
            .task(id: studio.flow.isFirst) { if studio.flow.isFirst { await studio.loadScenes() } }
            .task(id: studio.flow.choices.shoot.isBusy) { await studio.shoot() }
            .task(id: studio.sheetNeed) { await studio.drawSheet() }
    }
}
