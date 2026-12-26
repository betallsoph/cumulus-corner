import BoothCore
import BoothDesign
import SwiftUI

/// The clock of the current step. Red when it is almost over.
struct TimeLeft: View {
    let seconds: Int

    var body: some View {
        Text(CommonText.clock(seconds))
            .font(Theme.bold(28))
            .monospacedDigit()
            .foregroundStyle(seconds <= StepClock.warningSeconds ? Theme.red700 : .black)
            .fixedSize()
    }
}

/// One line about the time, the same on both screens.
enum ClockText {
    static func notice(_ flow: FlowModel) -> String? {
        let language = flow.language
        switch flow.timeNotice {
        case nil: return nil
        case .machineShoots:
            return language.pick(
                "Hết giờ chụp. Máy chụp nốt cho đủ khung, bạn nhìn vào màn lớn nhé.",
                "Shooting time is over. The booth takes the photos that are missing, please look at the big screen.")
        case .extraMinute:
            return language.pick(
                "Tiệm cho bạn thêm 1 phút. Hết phút này máy tự chọn ảnh giúp bạn rồi in.",
                "Here is one more minute. After it the photos are chosen for you and printed.")
        case .almostOver: return almostOver(flow, language)
        }
    }

    private static func almostOver(_ flow: FlowModel, _ language: Language) -> String {
        switch flow.step {
        case .ticket, .frame, .background, .character, .done:
            language.pick(
                "Sắp hết giờ. Hết giờ thì máy lấy cái đang hiện trên màn lớn.",
                "Time is almost over. What the big screen shows now will be taken.")
        case .shoot where flow.choices.shoot.count < flow.photoCount:
            language.pick(
                "Sắp hết giờ chụp. Thiếu tấm nào thì máy tự chụp cho đủ khung.",
                "Shooting time is almost over. Missing photos will be taken by themselves.")
        case .shoot:
            language.pick(
                "Sắp hết giờ chụp. Hết giờ thì mình qua bước chọn ảnh.",
                "Shooting time is almost over. Next you choose your photos.")
        case .select:
            language.pick(
                "Sắp hết giờ chọn ảnh. Chưa xong thì bạn được thêm 1 phút.",
                "Time to choose is almost over. If you need it, you get one more minute.")
        case .addons:
            language.pick(
                "Sắp hết giờ. Chưa kịp đặt thì ra quầy vẫn mua được.",
                "Time is almost over. You can still buy extras at the counter.")
        case .consent:
            language.pick(
                "Sắp hết giờ. Bạn không trả lời thì tiệm hiểu là không.",
                "Time is almost over. No answer means no.")
        }
    }
}
