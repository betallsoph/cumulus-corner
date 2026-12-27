import BoothLink
import SwiftUI

/// Menu for staff: which iPad is the panel of this booth.
struct PanelCommands: Commands {
    let panel: PanelHost?

    var body: some Commands {
        CommandMenu(PanelMenuText.menu) {
            if let panel {
                Text(state(of: panel))
                if panel.code == nil {
                    Button(panel.pair == nil ? PanelMenuText.pair : PanelMenuText.pairAnother) {
                        panel.startPairing()
                    }
                } else {
                    Button(PanelMenuText.stopPairing) { panel.stopPairing() }
                }
                if panel.pair != nil {
                    Divider()
                    Button(PanelMenuText.unpair) { panel.unpair() }
                }
            }
        }
    }

    private func state(of panel: PanelHost) -> String {
        guard panel.pair != nil else { return PanelMenuText.onThisMac }
        return panel.isConnected ? PanelMenuText.connected : PanelMenuText.away
    }
}

enum PanelMenuText {
    static let menu = "Bảng bấm"
    static let onThisMac = "Chưa có iPad, bảng bấm là cửa sổ trên máy này"
    static let connected = "iPad đang nối"
    static let away = "iPad chưa nối được"
    static let pair = "Ghép iPad"
    static let pairAnother = "Ghép iPad khác"
    static let stopPairing = "Thôi ghép"
    static let unpair = "Bỏ iPad, bấm trên máy này"
}
