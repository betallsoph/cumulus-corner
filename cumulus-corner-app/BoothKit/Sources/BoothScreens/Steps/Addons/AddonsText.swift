import BoothDesign

enum AddonsText {
    static let title = "Mua thêm"
    static let notes = [
        Note(label: CommonText.later, body: "Khách mua ảnh số mà chưa để lại số Zalo thì hỏi số ở màn này."),
        Note(label: CommonText.undecided, body: "Màn này hiện lúc nào, và mất mạng thì ẩn đi hay báo cho khách."),
    ]

    static let extraPrint = "In thêm ảnh giấy, 15.000đ mỗi tấm"
    static let digital = "Ảnh số và video, 10.000đ"
    static let minus = "Bớt"
    static let plus = "Thêm"
    static let on = "Có mua"
    static let off = "Không mua"
    static let total = "Tổng cộng"
    static let payAtCounter = "Trả ở quầy"
    static let payByQr = "Quét mã QR"
    static let bigQr = "Mã QR trả tiền"
}
