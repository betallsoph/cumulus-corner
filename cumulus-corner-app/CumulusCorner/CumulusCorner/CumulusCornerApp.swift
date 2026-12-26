import BoothCore
import BoothDesign
import BoothScreens
import SwiftUI

@main
struct CumulusCornerApp: App {
    @State private var studio = Studio.forThisLaunch()

    private var flow: FlowModel { studio.flow }

    init() {
        // macOS remembers which windows were open last time. Opened in the background, the app
        // would then come up with none of them, so it never reads that memory.
        UserDefaults.standard.register(defaults: ["ApplePersistenceIgnoreState": true])
        Theme.loadFonts()
    }

    var body: some Scene {
        // The two default sizes fit side by side on a MacBook Air.
        Window(CommonText.bigWindow, id: "big") {
            ScaledScreen(BigScreenView.size) {
                BigScreenView(
                    flow: flow, pictures: studio.pictures,
                    mirror: MirrorView(studio: studio)
                        .accessibilityElement()
                        .accessibilityIdentifier("mirror"))
            }
            .frame(minWidth: 480, minHeight: 270)
            .onChange(of: flow.isFirst) { studio.clear() }
            .task(id: studio.cameraNeed) {
                if studio.cameraNeed != nil { await studio.runCamera() }
            }
            .task(id: studio.mirrorNeed) { await studio.runScene() }
            .task(id: flow.isFirst) { if flow.isFirst { await studio.loadScenes() } }
            .task { await studio.runClock() }
            .task(id: flow.choices.shoot.isBusy) { await studio.shoot() }
            .task(id: studio.sheetNeed) { await studio.drawSheet() }
            .modifier(ShopTasks(studio: studio))
        }
        .defaultSize(width: 640, height: 360)
        .defaultPosition(.topLeading)
        .defaultLaunchBehavior(.presented)

        Window(CommonText.panelWindow, id: "panel") {
            ScaledScreen(PanelView.size) { PanelView(flow: flow, pictures: studio.pictures) }
                .frame(minWidth: 640, minHeight: 480)
        }
        .defaultSize(width: 780, height: 585)
        .defaultPosition(.topTrailing)
        .defaultLaunchBehavior(.presented)
        .commands {
            CommandMenu(CommonText.stepMenu) {
                ForEach(flow.journey.steps) { step in
                    Button(flow.journey.menuName(of: step)) { flow.jump(to: step) }
                }
            }
            CameraCommands(studio: studio)
            ShopCommands(studio: studio)
        }
    }
}
