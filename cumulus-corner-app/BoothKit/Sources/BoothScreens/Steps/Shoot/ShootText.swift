import BoothCore
import BoothDesign

enum ShootText {
    static func title(_ language: Language) -> String { language.pick("Chụp ảnh", "Take photos") }
    static let notes = [
        Note(label: CommonText.undecided, body: "Mỗi tấm đếm ngược mấy giây, đang để tạm \(Shooting.countdownSeconds) giây."),
        Note(label: CommonText.later, body: "Màn lớn soi như gương, còn ảnh in ra đúng chiều thật."),
    ]

    static func byItself(_ language: Language) -> String {
        language.pick(
            "Máy tự đếm rồi chụp. Bạn nhìn lên màn lớn nhé!",
            "The booth counts down and shoots by itself. Look at the big screen!")
    }
    static func allTaken(_ language: Language) -> String {
        language.pick(
            "Đã chụp hết. Bạn đi tiếp để chọn ảnh nhé.", "All photos are taken. Go on to choose.")
    }
    /// Without a number for a package that has no limit.
    static func shotCount(_ count: Int, of poses: Int?, _ language: Language) -> String {
        guard let poses else { return language.pick("Đã chụp \(count) kiểu", "Photos taken: \(count)") }
        return language.pick("Đã chụp \(count) / \(poses) kiểu", "Photos taken: \(count) of \(poses)")
    }
    static func reshoot(_ left: Int, _ language: Language) -> String {
        language.pick("Chụp lại: còn \(left) tấm", "Photos left to take: \(left)")
    }
    static func mayLeave(after count: Int, _ language: Language) -> String {
        language.pick(
            "Đủ \(count) kiểu là bạn đi tiếp được, không cần chờ máy chụp hết.",
            "After \(count) photos you can go on. No need to wait for all of them.")
    }
    /// Nobody is filmed without knowing it.
    static func isFilming(_ language: Language) -> String {
        language.pick(
            "Máy đang quay video tua nhanh cho bạn, từ lúc vào bước này tới lúc chụp xong.",
            "The booth is filming a fast video for you, from this step until the last photo.")
    }
    static func failed(_ language: Language) -> String {
        language.pick("Tấm này chưa chụp được, máy chụp lại nhé.", "That photo did not work. The booth takes it again.")
    }
}
