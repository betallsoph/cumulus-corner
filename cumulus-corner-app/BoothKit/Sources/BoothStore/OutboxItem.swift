import Foundation

/// One thing that still has to reach the shop server.
public protocol OutboxItem: Codable, Equatable, Sendable {
    /// Start of the file name. It is saved, so it never changes.
    static var kind: String { get }
    var id: String { get }
}

/// A sheet for the printer.
public struct PrintItem: OutboxItem {
    public enum Purpose: String, Codable, Sendable {
        case package
        case extra
    }

    public static let kind = "print"
    /// The job id. The shop prints an id only once, however often it is sent.
    public let id: String
    public var purpose: Purpose
    public var copies: Int
    public var sessionID: String
    /// Name of the picture in the visit's folder.
    public var sheet: String

    public init(id: String, purpose: Purpose, copies: Int, sessionID: String, sheet: String) {
        self.id = id
        self.purpose = purpose
        self.copies = copies
        self.sessionID = sessionID
        self.sheet = sheet
    }
}

/// The sheet of a package with more photos on it than the package has. It waits for the money.
public struct HeldSheet: Codable, Equatable, Sendable {
    /// What was bought, by its name on the price list.
    public var reshootID: String
    /// Numbers of the photos that came with it.
    public var photos: [Int]
    /// The job id of the package, whichever of the two sheets it prints in the end.
    public var printID: String
    public var copies: Int

    public init(reshootID: String, photos: [Int], printID: String, copies: Int) {
        self.reshootID = reshootID
        self.photos = photos
        self.printID = printID
        self.copies = copies
    }
}

/// An order for extras or more photos that may still be paid, also after the customers left the
/// booth.
public struct OrderItem: OutboxItem {
    public static let kind = "order"
    /// Made before the order is paid. It becomes the job id of the extra prints, so asking twice
    /// about a paid order never prints twice.
    public let id: String
    /// The server's name for the order. `nil` while it does not know the order yet.
    public var orderID: String?
    public var extraPrints: Int
    public var hasDigital: Bool
    /// `nil` when the sheet is printed already, and only the extras wait.
    public var held: HeldSheet?
    public var sessionID: String
    public var createdAt: Date

    public init(
        id: String, orderID: String?, extraPrints: Int, hasDigital: Bool, held: HeldSheet? = nil,
        sessionID: String, createdAt: Date
    ) {
        self.id = id
        self.orderID = orderID
        self.extraPrints = extraPrints
        self.hasDigital = hasDigital
        self.held = held
        self.sessionID = sessionID
        self.createdAt = createdAt
    }
}

/// The digital files of one visit.
public struct FilesItem: OutboxItem {
    public static let kind = "files"
    public var id: String { "all" }
    /// Opens the customers' photos, so it never goes into a log.
    public var code: String
    public var sessionID: String
    public var packageID: String
    /// Without it the customers see previews with a watermark until they buy.
    public var hasDigital: Bool
    public var language: String
    /// As the server wants it, for example `2026-12-25T10:00:00Z`.
    public var shotAt: String

    public init(
        code: String, sessionID: String, packageID: String, hasDigital: Bool, language: String,
        shotAt: String
    ) {
        self.code = code
        self.sessionID = sessionID
        self.packageID = packageID
        self.hasDigital = hasDigital
        self.language = language
        self.shotAt = shotAt
    }
}
