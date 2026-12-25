import BoothCore
import BoothDesign

enum ConsentText {
    static func title(_ language: Language) -> String {
        language.pick("Cho tiệm dùng ảnh của bạn?", "May we use your photos?")
    }
    static let notes = [Note(label: CommonText.undecided, body: "Đã chốt là hỏi ở cuối phiên, trong buồng. Chưa chốt hỏi chung một câu hay hai câu riêng, và khách không trả lời thì tính sao.")]

    static func tv(_ language: Language) -> String {
        language.pick("Chiếu ảnh lên TV của tiệm", "Show them on the TV in our shop")
    }
    static func mosaic(_ language: Language) -> String {
        language.pick("Ghép vào tranh lớn của tiệm", "Use them in the big picture of our shop")
    }
    static func yes(_ language: Language) -> String { language.pick("Có", "Yes") }
    static func no(_ language: Language) -> String { language.pick("Không", "No") }
    static func bigConsent(_ language: Language) -> String {
        language.pick("Ảnh khách vừa chọn", "The photos you chose")
    }
}
