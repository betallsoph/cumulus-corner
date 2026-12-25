import BoothDesign

enum SelectText {
    static let title = "Chọn ảnh"
    static let notes = [
        Note(label: CommonText.undecided, body: "Số ô tùy mẫu khung. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
        Note(label: CommonText.undecided, title: "Chụp lại", body: "Đã chốt là có chụp lại, trả thêm tiền và rẻ hơn giá vé. Chưa chốt chụp lại nguyên một lượt hay mua thêm vài kiểu, giá bao nhiêu, mỗi phiên mấy lần."),
    ]

    static func picked(_ numbers: [Int]) -> String {
        "Đã chọn: " + (numbers.isEmpty ? "chưa có" : numbers.map(String.init).joined(separator: ", "))
    }
}
