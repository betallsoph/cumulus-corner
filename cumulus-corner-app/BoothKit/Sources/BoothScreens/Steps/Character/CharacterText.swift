import BoothCore
import BoothDesign

enum CharacterText {
    static func title(_ language: Language) -> String {
        language.pick("Chọn nhân vật và dáng", "Choose a character and poses")
    }
    static let notes = [
        Note(label: CommonText.undecided, body: "Gói nào có nhân vật và trò khớp dáng, bây giờ gói nào cũng có. Bốn dáng này chỉ là dáng mẫu."),
        Note(label: CommonText.later, body: "Gấu và bò là hình vẽ tạm. Bỏ hình thật vào thư mục nhân vật là chúng tự nhường chỗ."),
    ]

    static func characters(_ language: Language) -> String { language.pick("Nhân vật", "Characters") }
    static func nobody(_ language: Language) -> String { language.pick("Không có ai", "Nobody") }
    static func poses(_ language: Language) -> String { language.pick("Trò khớp dáng", "Copy a pose") }
    static func aboutPoses(_ language: Language) -> String {
        language.pick(
            "Chọn mấy dáng cũng được, mỗi tấm một dáng. Làm giống là máy chụp sớm hơn.",
            "Pick as many as you like, one per photo. Copy it and the booth shoots sooner.")
    }

    static func copied(_ score: Double, _ language: Language) -> String {
        let percent = Int((score * 100).rounded())
        return language.pick("Giống \(percent)%", "\(percent)% the same")
    }
    static func hold(_ language: Language) -> String { language.pick("Giữ yên nhé!", "Hold it!") }
}
