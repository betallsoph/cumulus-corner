import BoothCore
import BoothDesign

enum SelectText {
    static func title(_ language: Language) -> String { language.pick("Chọn ảnh", "Choose photos") }
    static let notes = [
        Note(label: CommonText.undecided, title: "Chụp lại", body: "Gói còn kiểu chưa chụp thì có bán chụp lại không."),
    ]

    static func picked(_ count: Int, of places: Int, _ language: Language) -> String {
        language.pick("Đã chọn \(count) / \(places) tấm", "Chosen: \(count) of \(places)")
    }
    /// With a real ticket this press is final.
    static func print(_ language: Language) -> String {
        language.pick("Chọn xong, in ảnh", "Done, print them")
    }

    static func reshoot(_ language: Language) -> String {
        language.pick("Chụp lại", "Shoot more")
    }
    static func offer(_ offer: Reshoot, _ language: Language) -> String {
        let price = CommonText.money(offer.priceVnd)
        return language.pick(
            "Chụp lại \(offer.shots) tấm, \(price)",
            "\(offer.shots) more \(offer.shots == 1 ? "photo" : "photos"), \(price)")
    }
    static func photosStay(_ language: Language) -> String {
        language.pick(
            "Các tấm đã chụp vẫn còn. Chụp lại xong thì bạn chọn trong cả tấm cũ lẫn tấm mới. Mỗi lượt chụp mua được một lần.",
            "Your photos stay. Afterwards you choose from the old and the new ones. Only once per visit.")
    }
    static func shootNow(_ language: Language) -> String {
        language.pick("Chụp luôn", "Shoot now")
    }
    static func payLater(_ language: Language) -> String {
        language.pick(
            "Bấm Chụp luôn là máy chụp liền. Bạn trả tiền ở quầy sau, trả xong máy mới in ảnh. Đổi ý không trả thì máy in bằng mấy tấm chụp lần đầu.",
            "Shooting starts right away. You pay at the counter afterwards, and then your photos are printed. If you decide not to pay, the print has only your first photos.")
    }
    static func packageHasMore(_ language: Language) -> String {
        language.pick(
            "Gói của bạn chưa chụp hết. Muốn chụp tiếp mà không trả thêm thì bấm Quay lại hai lần.",
            "Your package still has photos left. To take them for free, press Back twice.")
    }
    static func shootTheRest(_ left: Int, _ language: Language) -> String {
        language.pick("Chụp tiếp \(left) tấm", "Take \(left) more")
    }

    static func failed(_ language: Language) -> String {
        language.pick(
            "Chưa lưu được ảnh để in. Bạn bấm lại, vẫn không được thì gọi nhân viên.",
            "The sheet could not be saved. Press again, or call our staff.")
    }
}
