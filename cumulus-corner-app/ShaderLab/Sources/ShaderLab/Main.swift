import AppKit
import SwiftUI

@main
enum Main {
    static func main() throws {
        if CommandLine.arguments.contains("--measure") {
            try Measure.printAll()
            Task {
                do {
                    try await Measure.printMirror()
                    exit(0)
                } catch {
                    print(error)
                    exit(1)
                }
            }
            dispatchMain()
        } else {
            LabApp.main()
        }
    }
}

struct LabApp: App {
    @State private var model = LabModel(drafts: Drafts.folder)
    @State private var mirror = MirrorModel()
    private let run = MirrorRun(CommandLine.arguments)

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
        .defaultLaunchBehavior(run == nil ? .automatic : .suppressed)
        Window(LabText.mirror, id: "mirror") {
            MirrorView(model: mirror).task { await measureAndQuit() }
        }
        .defaultSize(width: 1360, height: 760)
        .defaultLaunchBehavior(run == nil ? .automatic : .presented)
    }

    /// Stays open when something went wrong, so the window can say what.
    private func measureAndQuit() async {
        guard let run else { return }
        await mirror.measure(run)
        if let problem = mirror.problem {
            print(problem)
        } else {
            NSApplication.shared.terminate(nil)
        }
    }
}
