import BoothCore
import BoothDesign

enum ShootText {
    static func title(_ language: Language) -> String { language.pick("Chụp ảnh", "Take photos") }
    static let notes = [
        Note(label: CommonText.undecided, body: "Đếm ngược mấy giây (đang để tạm \(Shooting.countdownSeconds) giây), đồng hồ tính từ bước nào, hết giờ chụp thì máy làm gì."),
        Note(label: CommonText.later, body: "Màn lớn soi như gương, còn ảnh in ra đúng chiều thật. Tách nền và nền đẹp làm sau."),
    ]

    static func shoot(_ language: Language) -> String { language.pick("Chụp", "Shoot") }
    /// Without a number for a package that has no limit.
    static func shotCount(_ count: Int, of poses: Int?, _ language: Language) -> String {
        guard let poses else { return language.pick("Đã chụp \(count) kiểu", "Photos taken: \(count)") }
        return language.pick("Đã chụp \(count) / \(poses) kiểu", "Photos taken: \(count) of \(poses)")
    }
    static func atLeast(_ count: Int, _ language: Language) -> String {
        language.pick(
            "Chụp ít nhất \(count) kiểu cho đủ khung đã chọn",
            "Take at least \(count) photos to fill the chosen frame")
    }
    static func failed(_ language: Language) -> String {
        language.pick("Chưa chụp được, bạn bấm lại nhé", "No photo was taken. Please press again")
    }
    static func cameraProblem(_ language: Language) -> String {
        language.pick("Camera đang bị ngắt, đang mở lại", "The camera was lost. Starting it again")
    }
}
