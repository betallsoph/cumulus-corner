import BoothCore
import SwiftUI

/// The camera, the scene behind the customers, their poses, the photos and the sheet.
struct CameraTasks: ViewModifier {
    let studio: Studio

    func body(content: Content) -> some View {
        let shot = studio.flow.currentShot
        content
            .task { await studio.prepareModels() }
            .task(id: studio.cameraNeed) {
                if studio.cameraNeed != nil { await studio.runCamera() }
            }
            .task(id: studio.mirrorNeed) { await studio.runScene() }
            .task(id: studio.flow.isFirst) { if studio.flow.isFirst { await studio.loadScenes() } }
            .task(id: studio.flow.wantsPose) { await studio.watchPose() }
            .task(id: shot) { if shot != nil { await studio.shoot() } }
            .onChange(of: studio.isFilming, initial: true) { studio.film() }
            .task(id: studio.sheetNeed) { await studio.drawSheet() }
            .onChange(of: studio.flow.isLast) { studio.keepCopiesOfATry() }
    }
}
