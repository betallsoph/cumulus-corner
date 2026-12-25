import BoothCore
import BoothDesign

enum AddonsText {
    static func title(_ language: Language) -> String { language.pick("Mua thêm", "Extras") }
    static let notes = [
        Note(label: CommonText.later, body: "Khách mua ảnh số mà chưa để lại số Zalo thì hỏi số ở màn này."),
        Note(label: CommonText.undecided, body: "Màn này hiện lúc nào, và mất mạng thì ẩn đi hay báo cho khách."),
    ]

    static func each(_ vnd: Int, _ language: Language) -> String {
        let price = CommonText.money(vnd)
        return language.pick("In thêm ảnh giấy, \(price) mỗi tấm", "Extra prints, \(price) each")
    }
    static func once(_ vnd: Int, _ language: Language) -> String {
        let price = CommonText.money(vnd)
        return language.pick("Ảnh số và video, \(price)", "Digital photos and video, \(price)")
    }
    static func minus(_ language: Language) -> String { language.pick("Bớt", "Fewer") }
    static func plus(_ language: Language) -> String { language.pick("Thêm", "More") }
    static func on(_ language: Language) -> String { language.pick("Có mua", "Yes") }
    static func off(_ language: Language) -> String { language.pick("Không mua", "No") }
    static func total(_ language: Language) -> String { language.pick("Tổng cộng", "Total") }
    static func payAtCounter(_ language: Language) -> String {
        language.pick("Trả ở quầy", "Pay at the counter")
    }
    static func payByQr(_ language: Language) -> String {
        language.pick("Quét mã QR", "Scan a QR code")
    }
    static func bigQr(_ language: Language) -> String {
        language.pick("Mã QR trả tiền", "The QR code to pay")
    }
    static func nothing(_ language: Language) -> String {
        language.pick("Không mua thêm", "Buy nothing")
    }
    static func order(_ language: Language) -> String { language.pick("Đặt mua", "Order") }
    static func changeMind(_ language: Language) -> String {
        language.pick("Đổi ý, chọn lại", "Change my order")
    }

    static func askingPrices(_ language: Language) -> String {
        language.pick("Đang xem giá", "Looking up the prices")
    }
    static func closed(_ language: Language) -> String {
        language.pick(
            "Lúc này chưa mua thêm được trong buồng. Bạn hỏi ở quầy giúp nhé.",
            "Extras cannot be bought in the booth right now. Please ask at the counter.")
    }
    static func asking(_ language: Language) -> String {
        language.pick("Đang đặt mua", "Placing your order")
    }
    static func failed(_ language: Language) -> String {
        language.pick(
            "Chưa đặt được. Bạn bấm Đặt mua lần nữa, hoặc mua ở quầy.",
            "The order did not go through. Press Order again, or buy at the counter.")
    }
    static func ended(_ language: Language) -> String {
        language.pick(
            "Đơn vừa rồi đã hủy hoặc hết giờ chờ. Bạn đặt lại được.",
            "That order was cancelled or ran out of time. You can order again.")
    }
    static func payLater(_ language: Language) -> String {
        language.pick(
            "Bạn trả tiền ở quầy khi ra khỏi buồng. Tiệm nhận tiền rồi mới in thêm.",
            "Pay at the counter when you leave the booth. We print once it is paid.")
    }
    static func payNow(_ language: Language) -> String {
        language.pick(
            "Quét mã bằng ứng dụng ngân hàng. Không cần đợi ở đây, tiền về là tiệm in.",
            "Scan with your bank app. No need to wait here, we print once it is paid.")
    }
    static func note(_ text: String, _ language: Language) -> String {
        language.pick("Nội dung chuyển khoản: ", "Transfer note: ") + text
    }
    static func paid(_ language: Language) -> String {
        language.pick("Đã nhận tiền. Cảm ơn bạn!", "Payment received. Thank you!")
    }
}
