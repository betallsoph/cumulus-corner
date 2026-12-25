import BoothCore
import BoothDesign

enum ShootText {
    static let title = "Chụp ảnh"
    static let notes = [
        Note(label: CommonText.later, body: "Camera làm sau. Chỗ này sẽ hiện khách như soi gương, còn ảnh in ra thì đúng chiều thật."),
        Note(label: CommonText.undecided, body: "Đếm ngược mấy giây, đồng hồ tính từ bước nào, hết giờ chụp thì máy làm gì."),
    ]

    static let shoot = "Chụp"
    static func shotCount(_ count: Int) -> String {
        "Đã chụp \(count) / \(ShotCounter.samplePoses) kiểu"
    }
    static let bigShoot = "Hình soi như gương từ camera"
}
