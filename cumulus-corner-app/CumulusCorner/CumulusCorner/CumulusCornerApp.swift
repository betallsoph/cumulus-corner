import BoothCore
import BoothDesign
import BoothLink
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
            .modifier(CameraTasks(studio: studio))
            .modifier(VisitTasks(studio: studio))
            .modifier(ShopTasks(studio: studio))
            .modifier(PanelTasks(panel: studio.panel))
            // The camera, the countdown and the clocks live as long as this window does, so
            // nobody may close it by accident in the middle of a visit.
            .windowDismissBehavior(.disabled)
            .windowMinimizeBehavior(.disabled)
        }
        .defaultSize(width: 640, height: 360)
        .defaultPosition(.topLeading)
        .defaultLaunchBehavior(.presented)

        Window(CommonText.panelWindow, id: "panel") {
            ScaledScreen(PanelView.size) { PanelView(flow: flow, pictures: studio.pictures) }
                .frame(minWidth: 640, minHeight: 480)
                // Without an iPad this is the only place where customers can press.
                .windowDismissBehavior(studio.panel?.pair == nil ? .disabled : .automatic)
                .windowMinimizeBehavior(studio.panel?.pair == nil ? .disabled : .automatic)
        }
        .defaultSize(width: 780, height: 585)
        .defaultPosition(.topTrailing)
        // With an iPad the customers press there. The window can still be opened from the menu.
        .defaultLaunchBehavior(studio.panel?.pair == nil ? .presented : .suppressed)
        .commands {
            CommandMenu(CommonText.stepMenu) {
                ForEach(flow.journey.steps) { step in
                    Button(flow.journey.menuName(of: step)) { flow.jump(to: step) }
                }
            }
            CameraCommands(studio: studio)
            ShopCommands(studio: studio)
            PanelCommands(panel: studio.panel)
        }
    }
}
