import BoothDesign

enum SelectText {
    static let title = "Chọn ảnh"
    static let notes = [
        Note(label: CommonText.undecided, body: "Số ô tùy mẫu khung. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
        Note(label: CommonText.undecided, title: "Chụp lại", body: "Đã chốt: coi hết mà không ưng thì chụp thêm vài tấm ngay ở bước này, trước khi in, trả thêm tiền. Chưa chốt mỗi lần mấy tấm, giá bao nhiêu, mỗi phiên mấy lần."),
    ]

    static func picked(_ numbers: [Int]) -> String {
        "Đã chọn: " + (numbers.isEmpty ? "chưa có" : numbers.map(String.init).joined(separator: ", "))
    }
}
