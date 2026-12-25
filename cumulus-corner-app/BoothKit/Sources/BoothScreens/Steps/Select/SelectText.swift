import BoothCore
import BoothDesign

enum SelectText {
    static func title(_ language: Language) -> String { language.pick("Chọn ảnh", "Choose photos") }
    static let notes = [
        Note(label: CommonText.undecided, body: "Phải chọn đủ số ô của khung mới đi tiếp được. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
        Note(label: CommonText.undecided, title: "Chụp lại", body: "Khách đã bấm in rồi tiền chụp lại mới về thì tính sao. Gói còn kiểu chưa chụp thì có bán chụp lại không."),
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
    static func packageHasMore(_ language: Language) -> String {
        language.pick(
            "Gói của bạn chưa chụp hết. Muốn chụp tiếp mà không trả thêm thì bấm Quay lại hai lần.",
            "Your package still has photos left. To take them for free, press Back twice.")
    }
    static func payAtCounter(_ language: Language) -> String {
        language.pick(
            "Nhờ một bạn ra quầy trả tiền. Quầy nhận tiền xong là máy tự qua bước chụp. Không chụp lại nữa thì bấm Quay lại.",
            "Please have one of you pay at the counter. Shooting starts by itself once it is paid. If you do not want more photos, press Back.")
    }
    static func payNow(_ language: Language) -> String {
        language.pick(
            "Quét mã bằng ứng dụng ngân hàng. Tiền về là máy tự qua bước chụp. Không chụp lại nữa thì bấm Quay lại.",
            "Scan with your bank app. Shooting starts by itself once it is paid. If you do not want more photos, press Back.")
    }
    static func reshootFailed(_ language: Language) -> String {
        language.pick(
            "Chưa đặt được. Bạn bấm Đặt mua lần nữa, vẫn không được thì gọi nhân viên.",
            "The order did not go through. Press Order again, or call our staff.")
    }
    /// The sheet is final, so money that comes after it buys nothing.
    static func unpaidReshoot(_ language: Language) -> String {
        language.pick(
            "Đơn chụp lại chưa trả tiền. In ảnh rồi thì không chụp lại được nữa.",
            "Your extra photos are not paid yet. Once you print, no more can be taken.")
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
