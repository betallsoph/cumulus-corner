import BoothDesign

enum SelectText {
    static let title = "Chọn ảnh"
    static let notes = [
        Note(label: CommonText.undecided, body: "Số ô tùy mẫu khung. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
        Note(label: CommonText.later, title: "Chụp lại", body: "Đã chốt: coi hết mà không ưng thì chụp thêm ngay ở bước này, trước khi in. 1 tấm 15.000đ, 3 tấm 20.000đ, mỗi phiên một lần. Nút bấm làm chung với camera."),
    ]

    static func picked(_ numbers: [Int]) -> String {
        "Đã chọn: " + (numbers.isEmpty ? "chưa có" : numbers.map(String.init).joined(separator: ", "))
    }
}
