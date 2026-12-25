import BoothCore
import BoothDesign

enum CharacterText {
    static func title(_ language: Language) -> String {
        language.pick("Chọn nhân vật và dáng", "Choose a character and a pose")
    }
    static let notes = [Note(label: CommonText.undecided, body: "Khách chọn nhân vật và dáng trước khi chụp để tay nhân vật khoác đúng vai. Chưa chốt gói nào có nhân vật, có những nhân vật nào, và có dùng trò khớp dáng để tự chụp không.")]

    static func characters(_ language: Language) -> String { language.pick("Nhân vật", "Characters") }
    static func poses(_ language: Language) -> String { language.pick("Dáng", "Poses") }
    static func bigCharacter(_ language: Language) -> String {
        language.pick("Nhân vật đứng cạnh khách", "The character next to you")
    }
}
