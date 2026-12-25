import BoothDesign

enum ConsentText {
    static let title = "Cho tiệm dùng ảnh của bạn?"
    static let notes = [Note(label: CommonText.undecided, body: "Đã chốt là hỏi ở cuối phiên, trong buồng. Chưa chốt hỏi chung một câu hay hai câu riêng, và khách không trả lời thì tính sao.")]

    static let tv = "Chiếu ảnh lên TV của tiệm"
    static let mosaic = "Ghép vào tranh lớn của tiệm"
    static let yes = "Có"
    static let no = "Không"
    static let bigConsent = "Ảnh khách vừa chọn"
}
