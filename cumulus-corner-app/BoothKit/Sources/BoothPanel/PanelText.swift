import BoothCore
import BoothLink

/// Customers read their own language, staff read Vietnamese.
enum PanelText {
    static let pairing = "Ghép iPad này với buồng"
    static let howToPair =
        "Trên máy Mac của buồng, bấm menu “Bảng bấm” rồi “Ghép iPad”. Màn lớn sẽ hiện sáu số, gõ sáu số đó vào đây."
    static let looking = "Đang tìm buồng nào đang chờ ghép"
    static let delete = "Xóa"
    static let pair = "Ghép"
    static let keep = "Giữ nguyên"
    static let unpair = "Bỏ ghép iPad này"

    static func problem(_ problem: PanelRemote.PairingProblem) -> String {
        switch problem {
        case .wrongCode: "Mã không đúng, gõ lại giúp mình"
        case .noAnswer: "Chưa ghép được, thử lại lần nữa"
        }
    }

    static func waiting(_ status: PanelRemote.Status, _ language: Language) -> String {
        switch (status, language) {
        case (.wrongVersion, .vi): "Nhờ bạn gọi nhân viên giúp tiệm"
        case (.wrongVersion, .en): "Please call our staff"
        case (_, .vi): "Đang nối lại với buồng, chờ xíu nhé"
        case (_, .en): "Reconnecting, one moment please"
        }
    }

    static func clockStands(_ language: Language) -> String {
        switch language {
        case .vi: "Đồng hồ đang đứng yên, giờ của bạn không mất đi đâu hết."
        case .en: "The clock stands still, so you lose no time."
        }
    }
}
