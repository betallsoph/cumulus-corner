import AppKit
import SwiftUI

@main
enum Main {
    static func main() throws {
        if CommandLine.arguments.contains("--measure") {
            try Measure.printAll()
        } else {
            LabApp.main()
        }
    }
}

struct LabApp: App {
    @State private var model = LabModel(drafts: Drafts.folder)

    init() {
        // Started from the terminal there is no app bundle, so ask for a normal window.
        NSApplication.shared.setActivationPolicy(.regular)
        NSApplication.shared.activate()
    }

    var body: some Scene {
        Window("ShaderLab", id: "lab") {
            LabView(model: model)
        }
        .defaultSize(width: 1180, height: 720)
    }
}
