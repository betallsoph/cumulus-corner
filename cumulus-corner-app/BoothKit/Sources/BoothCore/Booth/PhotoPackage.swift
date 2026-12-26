/// What a package on the price list means inside the booth. The numbers are those of
/// `shared-contracts/data/packages.json`, and a test compares them.
public struct PhotoPackage: Equatable, Identifiable, Sendable {
    public enum Paper: Equatable, Sendable {
        /// A 4x6 sheet that is cut into two strips.
        case strip
        case large
    }

    public var id: String
    /// The same in both languages.
    public var name: String
    /// `nil`: as many as the customers like.
    public var poses: Int?
    public var hasDigital: Bool
    /// The digital files come with a moving picture of all photos.
    public var hasGIF: Bool
    public var paper: Paper
    /// 4x6 sheets that come out of the printer. One sheet gives two strips.
    public var sheets: Int

    public static let all = [
        PhotoPackage(
            id: "hoc-sinh", name: "Học Sinh Đà Lạt", poses: 6, hasDigital: false, hasGIF: false,
            paper: .strip, sheets: 1),
        PhotoPackage(
            id: "cap-doi", name: "Đà Lạt Cặp Đôi", poses: 8, hasDigital: true, hasGIF: false,
            paper: .strip, sheets: 1),
        PhotoPackage(
            id: "nhom-ban", name: "Nhóm Bạn Du Hí", poses: 10, hasDigital: true, hasGIF: true,
            paper: .large, sheets: 2),
        PhotoPackage(
            id: "vip-dem", name: "Combo VIP Đêm", poses: nil, hasDigital: true, hasGIF: true,
            paper: .large, sheets: 5),
        PhotoPackage(
            id: "thuong-luu", name: "Gói Thượng Lưu", poses: nil, hasDigital: true, hasGIF: true,
            paper: .large, sheets: 6),
    ]

    public static func with(id: String) -> PhotoPackage? { all.first { $0.id == id } }
}
