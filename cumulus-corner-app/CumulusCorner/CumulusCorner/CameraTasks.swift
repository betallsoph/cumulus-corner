import BoothCore
import SwiftUI

/// The camera, the scene behind the customers, the photos and the sheet.
struct CameraTasks: ViewModifier {
    let studio: Studio

    func body(content: Content) -> some View {
        let shot = studio.flow.currentShot
        content
            .task(id: studio.cameraNeed) {
                if studio.cameraNeed != nil { await studio.runCamera() }
            }
            .task(id: studio.mirrorNeed) { await studio.runScene() }
            .task(id: studio.flow.isFirst) { if studio.flow.isFirst { await studio.loadScenes() } }
            .task(id: shot) { if shot != nil { await studio.shoot() } }
            .task(id: studio.sheetNeed) { await studio.drawSheet() }
    }
}
