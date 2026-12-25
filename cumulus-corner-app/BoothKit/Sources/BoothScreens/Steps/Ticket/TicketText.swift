import BoothCore
import BoothDesign

enum TicketText {
    static let title = "Nhập mã vé"
    static let notes = [Note(label: CommonText.later, body: "Mã vé sẽ được kiểm với máy chủ của tiệm. Bản này nhập 6 số nào cũng qua.")]

    static let delete = "Xóa"
    static let bigTicket = "Mời bạn nhập mã vé trên bảng bấm"
    static let booth = BoothIdentity(number: 1).name(in: .vi)
}
