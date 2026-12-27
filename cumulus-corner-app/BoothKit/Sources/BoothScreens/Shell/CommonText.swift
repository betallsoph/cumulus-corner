import BoothCore

/// Wording used by more than one step. Each step keeps its own words in its own folder.
/// Customers read Vietnamese or English, as their ticket says; staff read Vietnamese.
public enum CommonText {
    public static let bigWindow = "Màn lớn"
    public static let panelWindow = "Bảng bấm"
    public static let stepMenu = "Màn"

    static func next(_ language: Language) -> String { language.pick("Tiếp tục", "Continue") }
    static func back(_ language: Language) -> String { language.pick("Quay lại", "Back") }
    static func restart(_ language: Language) -> String { language.pick("Về màn chờ", "Finish") }
    static func tryAgain(_ language: Language) -> String { language.pick("Thử lại", "Try again") }
    static func visit(_ package: String, people: Int, _ language: Language) -> String {
        "\(package), \(people) " + language.pick("người", people == 1 ? "person" : "people")
    }

    static func cameraProblem(_ language: Language) -> String {
        language.pick("Camera đang bị ngắt, đang mở lại", "The camera was lost. Starting it again")
    }

    static func total(_ language: Language) -> String { language.pick("Tổng cộng", "Total") }
    static func payAtCounter(_ language: Language) -> String {
        language.pick("Trả ở quầy", "Pay at the counter")
    }
    static func order(_ language: Language) -> String { language.pick("Xác nhận", "Confirm") }
    static func ordering(_ language: Language) -> String {
        language.pick("Đang gửi đơn ra quầy", "Sending your order to the counter")
    }
    static func changeOrder(_ language: Language) -> String {
        language.pick("Đổi ý, chọn lại", "Change my order")
    }
    static func orderEnded(_ language: Language) -> String {
        language.pick(
            "Quầy đã hủy đơn vừa rồi. Bạn đặt lại được.",
            "The counter cancelled that order. You can order again.")
    }
    static func paid(_ language: Language) -> String {
        language.pick("Đã nhận tiền. Cảm ơn bạn!", "Payment received. Thank you!")
    }

    /// 4:05
    static func clock(_ seconds: Int) -> String {
        let rest = seconds % 60
        return "\(seconds / 60):\(rest < 10 ? "0" : "")\(rest)"
    }

    static let undecided = "Chưa chốt"
    static let later = "Làm sau"
    static let tryOut = "Chạy thử"

    /// 15.000đ, the same as the ticket page.
    static func money(_ vnd: Int) -> String {
        var text = String(vnd)
        var index = text.count - 3
        while index > 0 {
            text.insert(".", at: text.index(text.startIndex, offsetBy: index))
            index -= 3
        }
        return text + "đ"
    }
}

extension Language {
    func pick(_ vietnamese: String, _ english: String) -> String {
        switch self {
        case .vi: vietnamese
        case .en: english
        }
    }
}
