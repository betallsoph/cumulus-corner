import BoothLink
import BoothPanel
import SwiftUI

@main
struct TryApp: App {
    @State private var code = ProcessInfo.processInfo.environment["PAIR_CODE"]
    var body: some Scene {
        WindowGroup {
            if let code {
                Text(verbatim: "pairing").task {
                    let remote = PanelRemote()
                    let look = Task { await remote.lookForBooths() }
                    while remote.booths.isEmpty { try? await Task.sleep(for: .milliseconds(200)) }
                    look.cancel()
                    await remote.pair(with: remote.booths[0], code: code)
                    self.code = nil
                }
            } else {
                PanelRoot()
            }
        }
    }
}
