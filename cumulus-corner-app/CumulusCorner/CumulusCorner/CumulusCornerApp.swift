import BoothCore
import BoothDesign
import BoothScreens
import SwiftUI

@main
struct CumulusCornerApp: App {
    @State private var flow = FlowModel()

    init() {
        Theme.loadFonts()
    }

    var body: some Scene {
        // The two default sizes fit side by side on a MacBook Air.
        Window(CommonText.bigWindow, id: "big") {
            ScaledScreen(BigScreenView.size) { BigScreenView(flow: flow) }
                .frame(minWidth: 480, minHeight: 270)
        }
        .defaultSize(width: 640, height: 360)
        .defaultPosition(.topLeading)
        .defaultLaunchBehavior(.presented)
        .restorationBehavior(.disabled)

        Window(CommonText.panelWindow, id: "panel") {
            ScaledScreen(PanelView.size) { PanelView(flow: flow) }
                .frame(minWidth: 640, minHeight: 480)
        }
        .defaultSize(width: 780, height: 585)
        .defaultPosition(.topTrailing)
        .defaultLaunchBehavior(.presented)
        .restorationBehavior(.disabled)
        .commands {
            CommandMenu(CommonText.stepMenu) {
                ForEach(flow.journey.steps) { step in
                    Button(flow.journey.menuName(of: step)) { flow.jump(to: step) }
                }
            }
        }
    }
}
