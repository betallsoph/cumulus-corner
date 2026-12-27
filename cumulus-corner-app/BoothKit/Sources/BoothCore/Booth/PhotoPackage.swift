/// What a package on the price list means inside the booth. The numbers are those of
/// `shared-contracts/data/packages.json`, and a test compares them.
public struct PhotoPackage: Codable, Equatable, Identifiable, Sendable {
    public enum Paper: String, Codable, Equatable, Sendable {
        /// A 4x6 sheet that is cut into two strips.
        case strip
        case large
    }

    public var id: String
    /// The same in both languages.
    public var name: String
    /// The two together are the minutes the ticket page promises.
    public var shootMinutes: Int
    public var selectMinutes: Int
    /// `nil`: as many as the customers like.
    public var poses: Int?
    public var hasDigital: Bool
    /// The digital files come with a moving picture of all photos.
    public var hasGIF: Bool
    /// They come with a fast film of the whole visit.
    public var hasVideo: Bool
    public var paper: Paper
    /// 4x6 sheets that come out of the printer. One sheet gives two strips.
    public var sheets: Int

    public static let all = [
        PhotoPackage(
            id: "hoc-sinh", name: "Học Sinh Đà Lạt", shootMinutes: 5, selectMinutes: 7,
            poses: 6, hasDigital: false, hasGIF: false, hasVideo: false,
            paper: .strip, sheets: 1),
        PhotoPackage(
            id: "cap-doi", name: "Đà Lạt Cặp Đôi", shootMinutes: 5, selectMinutes: 7,
            poses: 8, hasDigital: true, hasGIF: false, hasVideo: false,
            paper: .strip, sheets: 1),
        PhotoPackage(
            id: "nhom-ban", name: "Nhóm Bạn Du Hí", shootMinutes: 6, selectMinutes: 9,
            poses: 10, hasDigital: true, hasGIF: true, hasVideo: false,
            paper: .large, sheets: 2),
        PhotoPackage(
            id: "vip-dem", name: "Combo VIP Đêm", shootMinutes: 7, selectMinutes: 11,
            poses: nil, hasDigital: true, hasGIF: true, hasVideo: true,
            paper: .large, sheets: 5),
        PhotoPackage(
            id: "thuong-luu", name: "Gói Thượng Lưu", shootMinutes: 8, selectMinutes: 14,
            poses: nil, hasDigital: true, hasGIF: true, hasVideo: true,
            paper: .large, sheets: 6),
    ]

    /// Stands in for a ticket while trying the app.
    static let sample = all[1]

    public static func with(id: String) -> PhotoPackage? { all.first { $0.id == id } }
}
