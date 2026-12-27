import BoothCore
import BoothDesign

enum TicketText {
    static func title(_ language: Language) -> String {
        language.pick("Nhập mã vé", "Enter your ticket code")
    }
    static let tryOutNotes = [
        Note(
            label: CommonText.tryOut,
            body: "Máy này chưa có tệp booth.json, nên nhập 6 số nào cũng qua và không gửi gì đi.")
    ]

    static let delete = "Xóa"
    static let bigTicket = "Mời bạn nhập mã vé trên bảng bấm"

    /// In both languages, because only the ticket says which one the customers read.
    static func message(_ check: TicketEntry.Check) -> [String] {
        switch check {
        case .typing: []
        case .asking: ["Đang kiểm tra mã vé", "Checking your code"]
        case .wrong:
            [
                "Mã này không đúng, đã dùng rồi hoặc hết hạn. Bạn xem lại vé nhé.",
                "This code is wrong, already used or expired. Please check your ticket.",
            ]
        case .locked(let seconds):
            [
                "Nhập sai nhiều lần quá. Bạn thử lại sau \(CommonText.clock(seconds)), hoặc gọi nhân viên.",
                "Too many wrong codes. Try again in \(CommonText.clock(seconds)), or call our staff.",
            ]
        case .noAnswer:
            [
                "Chưa nối được máy chủ của tiệm. Bấm Thử lại, vẫn không được thì gọi nhân viên.",
                "Cannot reach the shop server. Press Thử lại to try again, or call our staff.",
            ]
        case .needsStaff: closed
        case .reshootNotPaid:
            [
                "Quầy chưa nhận được tiền chụp lại. Bạn ra quầy trả tiền rồi nhập lại mã nhé.",
                "Your extra photos are not paid yet. Please pay at the counter, then enter the code again.",
            ]
        case .otherBooth:
            [
                "Ảnh của bạn nằm ở buồng kia. Bạn qua đó nhập mã nhé.",
                "Your photos are in the other booth. Please enter the code there.",
            ]
        case .visitGone:
            [
                "Lượt chụp này không mở lại được nữa. Bạn ra quầy hỏi nhân viên giúp nhé.",
                "This visit cannot be opened again. Please ask our staff at the counter.",
            ]
        }
    }

    static let closed = [
        "Buồng này chưa dùng được. Bạn gọi nhân viên giúp nhé.",
        "This booth is not ready. Please call our staff.",
    ]
}
