/// One camera the Mac can use right now.
public struct CameraInfo: Equatable, Identifiable, Sendable {
    public var id: String
    public var name: String
    /// An iPhone used as the Mac's camera (Continuity Camera).
    public var isPhone: Bool

    public init(id: String, name: String, isPhone: Bool) {
        self.id = id
        self.name = name
        self.isPhone = isPhone
    }

    /// The wanted camera while it is there. Otherwise an iPhone, because its photos have the most
    /// detail, and then whatever else there is.
    public static func pick(from cameras: [CameraInfo], wanted id: String?) -> CameraInfo? {
        cameras.first { $0.id == id } ?? cameras.first(where: \.isPhone) ?? cameras.first
    }
}
