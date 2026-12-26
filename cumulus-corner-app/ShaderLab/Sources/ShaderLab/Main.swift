import AppKit
import SwiftUI

@main
enum Main {
    static func main() throws {
        if CommandLine.arguments.contains("--measure") {
            try Measure.printAll()
            measure { try await Measure.printMirror() }
        } else if CommandLine.arguments.contains("--booth") {
            measure { try await BoothMeasure.printAll() }
        } else {
            LabApp.main()
        }
    }

    /// Without a window, and quits when it is done.
    private static func measure(_ work: @escaping @MainActor () async throws -> Void) -> Never {
        Task {
            do {
                try await work()
                exit(0)
            } catch {
                print(error)
                exit(1)
            }
        }
        dispatchMain()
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
            LabView(model: model, opensMirror: run != nil)
        }
        .defaultSize(width: 1180, height: 720)
        Window(LabText.mirror, id: "mirror") {
            MirrorView(model: mirror).task { await measureAndQuit() }
        }
        .defaultSize(width: 1360, height: 760)
    }

    /// Stays open when the run ended early, so nobody takes it for finished.
    private func measureAndQuit() async {
        guard let run else { return }
        if await mirror.measure(run) {
            NSApplication.shared.terminate(nil)
        } else {
            print("Stopped before the end. \(mirror.problem ?? "")")
        }
    }
}
