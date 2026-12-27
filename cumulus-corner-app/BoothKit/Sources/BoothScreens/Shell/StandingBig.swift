import BoothCore
import BoothDesign
import SwiftUI

/// The big screen while the iPad in the booth cannot be used. Time stands still meanwhile.
struct StandingBig: View {
    let standing: PanelStanding
    let language: Language

    var body: some View {
        VStack(spacing: 28) {
            Text(StandingText.title(standing, language)).font(Theme.bold(64))
            if case .pairing(let code) = standing {
                Text(code)
                    .font(Theme.bold(140))
                    .accessibilityIdentifier("pairing-code")
            }
            ForEach(StandingText.facts(standing, language), id: \.self) { fact in
                Text(fact).font(Theme.text(32))
            }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("panel-standing")
    }
}

enum StandingText {
    static func title(_ standing: PanelStanding, _ language: Language) -> String {
        switch standing {
        case .here: ""
        case .away: language.pick("Bảng bấm đang nối lại", "Reconnecting the panel")
        case .wrongVersion:
            language.pick("Nhờ bạn gọi nhân viên giúp tiệm", "Please call our staff")
        case .pairing: "Ghép bảng bấm"
        }
    }

    static func facts(_ standing: PanelStanding, _ language: Language) -> [String] {
        switch standing {
        case .here: []
        case .away:
            [
                language.pick(
                    "Đồng hồ đang đứng yên, giờ của bạn không mất đi đâu hết.",
                    "The clock stands still, so you lose no time."),
                language.pick(
                    "Chờ lâu quá thì bạn gọi nhân viên nhé.",
                    "If it takes too long, please call our staff."),
            ]
        case .wrongVersion:
            [
                language.pick(
                    "Bảng bấm trong buồng cần cập nhật. Đồng hồ đang đứng yên.",
                    "The panel in this booth needs an update. The clock stands still.")
            ]
        case .pairing: ["Gõ sáu số này trên iPad trong buồng. Mã dùng được trong hai phút."]
        }
    }
}
