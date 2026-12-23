import BoothKit
import PanelUI
import SwiftUI

@main
struct CumulusCornerApp: App {
    @State private var flow = FlowModel()

    init() {
        Theme.loadFonts()
    }

    var body: some Scene {
        // The two default sizes fit side by side on a MacBook Air.
        Window(FlowText.bigWindow, id: "big") {
            ScaledScreen(BigScreenView.size) { BigScreenView(flow: flow) }
                .frame(minWidth: 480, minHeight: 270)
        }
        .defaultSize(width: 640, height: 360)
        .defaultPosition(.topLeading)
        .defaultLaunchBehavior(.presented)
        .restorationBehavior(.disabled)

        Window(FlowText.panelWindow, id: "panel") {
            ScaledScreen(PanelView.size) { PanelView(flow: flow) }
                .frame(minWidth: 640, minHeight: 480)
        }
        .defaultSize(width: 780, height: 585)
        .defaultPosition(.topTrailing)
        .defaultLaunchBehavior(.presented)
        .restorationBehavior(.disabled)
        .commands {
            CommandMenu(FlowText.stepMenu) {
                ForEach(FlowStep.allCases) { step in
                    Button(FlowText.menuName(step)) { flow.jump(to: step) }
                }
            }
        }
    }
}
