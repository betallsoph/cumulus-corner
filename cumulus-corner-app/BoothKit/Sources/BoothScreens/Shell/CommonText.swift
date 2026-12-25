/// Wording used by more than one step, Vietnamese for now. Each step keeps its own words
/// in its own folder.
public enum CommonText {
    public static let bigWindow = "Màn lớn"
    public static let panelWindow = "Bảng bấm"
    public static let stepMenu = "Màn"

    static let next = "Tiếp tục"
    static let back = "Quay lại"
    static let restart = "Về màn chờ"

    static let undecided = "Chưa chốt"
    static let later = "Làm sau"

    /// 15.000đ, the same as the ticket page.
    static func money(_ vnd: Int) -> String {
        var text = String(vnd)
        var index = text.count - 3
        while index > 0 {
            text.insert(".", at: text.index(text.startIndex, offsetBy: index))
            index -= 3
        }
        return text + "đ"
    }
}
