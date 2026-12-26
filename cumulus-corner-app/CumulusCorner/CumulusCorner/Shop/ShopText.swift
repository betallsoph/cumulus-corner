/// Words for staff in the menu bar.
enum ShopText {
    static let menu = "Máy chủ"
    static let tryOut = "Chạy thử, không gửi gì đi"
    static let sendAgain = "Gửi lại các việc bị từ chối"

    static func connected(_ address: String) -> String { "Gọi máy chủ \(address)" }
    static func broken(_ problem: String) -> String { "Tệp booth.json không dùng được: \(problem)" }
    static func waiting(_ count: Int) -> String {
        count == 0 ? "Đã gửi hết ảnh in và ảnh số" : "Còn \(count) việc chưa gửi xong"
    }
    static func refused(_ count: Int) -> String { "Máy chủ từ chối \(count) việc" }

    static func unknownFeatures(_ words: [String]) -> String {
        "booth.json có tính năng app chưa biết: \(words.joined(separator: ", "))"
    }

    static let unreadable = "không đọc được"
    static func badField(_ name: String) -> String { "sai ở mục \(name)" }
    static func newerFormat(_ format: Int) -> String { "bản app này chưa hiểu format \(format)" }
}
