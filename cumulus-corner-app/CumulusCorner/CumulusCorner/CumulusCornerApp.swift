import SwiftUI

@main
struct CumulusCornerApp: App {
    @State private var camera = CameraModel.forThisLaunch()

    var body: some Scene {
        Window("Cumulus Corner", id: "main") {
            ContentView(camera: camera)
        }
        Settings {
            CameraSettingsView(camera: camera)
        }
    }
}
