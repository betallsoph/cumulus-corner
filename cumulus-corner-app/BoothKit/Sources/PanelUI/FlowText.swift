import BoothKit

/// Every sentence on both screens, Vietnamese for now.
public enum FlowText {
    public static let bigWindow = "Màn lớn"
    public static let panelWindow = "Bảng bấm"
    public static let stepMenu = "Màn"

    public static let next = "Tiếp tục"
    public static let back = "Quay lại"
    public static let restart = "Về màn chờ"

    public static let undecided = "Chưa chốt"
    public static let later = "Làm sau"

    public static func title(_ step: FlowStep) -> String {
        switch step {
        case .ticket: "Nhập mã vé"
        case .frame: "Chọn khung"
        case .background: "Chọn nền"
        case .character: "Chọn nhân vật và dáng"
        case .shoot: "Chụp ảnh"
        case .select: "Chọn ảnh"
        case .addons: "Mua thêm"
        case .consent: "Cho tiệm dùng ảnh của bạn?"
        case .done: "Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng"
        }
    }

    /// The last screen's title is a whole sentence, too long for a menu.
    public static func menuName(_ step: FlowStep) -> String {
        "\(step.rawValue + 1). " + (step == .done ? "Màn cuối" : title(step))
    }

    public struct Note: Sendable {
        public var label: String
        public var title: String?
        public var body: String
    }

    public static func notes(_ step: FlowStep) -> [Note] {
        switch step {
        case .ticket:
            [Note(label: later, body: "Mã vé sẽ được kiểm với máy chủ của tiệm. Bản này nhập 6 số nào cũng qua.")]
        case .frame:
            [Note(label: undecided, body: "Khung viền trắng dày có ở mọi gói hay chỉ vài gói, viền đều hay phần dưới dày hơn như ảnh Instax, dùng cho dải 2x6, tấm 4x6 hay cả hai.")]
        case .background:
            [Note(label: undecided, body: "Đã chốt có ba nguồn nền này. Chưa chốt gói nào được dùng nguồn nào, và ảnh khách tải lên đi qua dịch vụ mây nào.")]
        case .character:
            [Note(label: undecided, body: "Khách chọn nhân vật và dáng trước khi chụp để tay nhân vật khoác đúng vai. Chưa chốt gói nào có nhân vật, có những nhân vật nào, và có dùng trò khớp dáng để tự chụp không.")]
        case .shoot:
            [
                Note(label: later, body: "Camera làm sau. Chỗ này sẽ hiện khách như soi gương, còn ảnh in ra thì đúng chiều thật."),
                Note(label: undecided, body: "Đếm ngược mấy giây, đồng hồ tính từ bước nào, hết giờ chụp thì máy làm gì."),
            ]
        case .select:
            [
                Note(label: undecided, body: "Số ô tùy mẫu khung. Chưa chốt hết giờ chọn mà còn ô trống thì máy làm gì."),
                Note(label: undecided, title: "Chụp lại", body: "Đã chốt là có chụp lại, trả thêm tiền và rẻ hơn giá vé. Chưa chốt chụp lại nguyên một lượt hay mua thêm vài kiểu, giá bao nhiêu, mỗi phiên mấy lần."),
            ]
        case .addons:
            [
                Note(label: later, body: "Khách mua ảnh số mà chưa để lại số Zalo thì hỏi số ở màn này."),
                Note(label: undecided, body: "Màn này hiện lúc nào, và mất mạng thì ẩn đi hay báo cho khách."),
            ]
        case .consent:
            [Note(label: undecided, body: "Đã chốt là hỏi ở cuối phiên, trong buồng. Chưa chốt hỏi chung một câu hay hai câu riêng, và khách không trả lời thì tính sao.")]
        case .done:
            [Note(label: undecided, body: "Khách không mua thêm thì có cần nhắc chữ thanh toán không, và bao lâu thì tự về màn chờ.")]
        }
    }

    static let delete = "Xóa"
    static let thickFrame = "Viền trắng dày"
    static let frameLater = "Mẫu sẽ thiết kế sau"
    static let backgrounds = ["Ảnh phong cảnh", "Nền AI", "Ảnh của bạn"]
    static let characters = "Nhân vật"
    static let poses = "Dáng"
    static let shoot = "Chụp"
    static func shotCount(_ count: Int) -> String {
        "Đã chụp \(count) / \(FlowModel.samplePoses) kiểu"
    }
    public static let extraPrint = "In thêm ảnh giấy, 15.000đ mỗi tấm"
    public static let digital = "Ảnh số và video, 10.000đ"
    static let minus = "Bớt"
    static let plus = "Thêm"
    static let on = "Có mua"
    static let off = "Không mua"
    public static let total = "Tổng cộng"
    public static let payAtCounter = "Trả ở quầy"
    public static let payByQr = "Quét mã QR"
    static let tv = "Chiếu ảnh lên TV của tiệm"
    static let mosaic = "Ghép vào tranh lớn của tiệm"
    static let yes = "Có"
    static let no = "Không"

    public static let booth = BoothIdentity(number: 1).name(in: .vi)
    public static let bigTicket = "Mời bạn nhập mã vé trên bảng bấm"
    public static let bigFrame = "Ảnh của khách"
    public static let bigBackground = "Khách đứng trước nền đã chọn"
    public static let bigCharacter = "Nhân vật đứng cạnh khách"
    public static let bigShoot = "Hình soi như gương từ camera"
    public static let bigQr = "Mã QR trả tiền"
    public static let bigConsent = "Ảnh khách vừa chọn"
    public static func picked(_ numbers: [Int]) -> String {
        "Đã chọn: " + (numbers.isEmpty ? "chưa có" : numbers.map(String.init).joined(separator: ", "))
    }

    /// 15.000đ, the same as the ticket page.
    public static func money(_ vnd: Int) -> String {
        var text = String(vnd)
        var index = text.count - 3
        while index > 0 {
            text.insert(".", at: text.index(text.startIndex, offsetBy: index))
            index -= 3
        }
        return text + "đ"
    }
}
