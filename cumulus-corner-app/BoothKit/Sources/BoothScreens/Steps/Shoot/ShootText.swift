import BoothCore
import BoothDesign

enum ShootText {
    static let title = "Chụp ảnh"
    static let notes = [
        Note(label: CommonText.undecided, body: "Đếm ngược mấy giây (đang để tạm \(Shooting.countdownSeconds) giây), đồng hồ tính từ bước nào, hết giờ chụp thì máy làm gì."),
        Note(label: CommonText.later, body: "Màn lớn soi như gương, còn ảnh in ra đúng chiều thật. Tách nền và nền đẹp làm sau."),
    ]

    static let shoot = "Chụp"
    static func shotCount(_ count: Int) -> String {
        "Đã chụp \(count) / \(Shooting.samplePoses) kiểu"
    }
    static func atLeast(_ count: Int) -> String {
        "Chụp ít nhất \(count) kiểu cho đủ khung đã chọn"
    }
    static let failed = "Chưa chụp được, bạn bấm lại nhé"
    static let cameraProblem = "Camera đang bị ngắt, đang mở lại"
}
