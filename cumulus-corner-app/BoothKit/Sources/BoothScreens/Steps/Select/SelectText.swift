import BoothDesign

enum SelectText {
    static let title = "Chọn ảnh"
    static let notes = [
        Note(label: CommonText.undecided, body: "Phải chọn đủ số ô của khung mới đi tiếp được. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
        Note(label: CommonText.later, title: "Chụp lại", body: "Đã chốt: coi hết mà không ưng thì chụp thêm ngay ở bước này, trước khi in. 1 tấm 15.000đ, 3 tấm 20.000đ, mỗi phiên một lần. Nút bấm làm chung với phần thu tiền."),
    ]

    static func picked(_ count: Int, of places: Int) -> String {
        "Đã chọn \(count) / \(places) tấm"
    }
}
