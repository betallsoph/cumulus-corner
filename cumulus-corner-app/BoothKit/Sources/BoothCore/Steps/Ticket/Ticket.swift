/// What a right ticket code opens.
public struct Ticket: Codable, Equatable, Sendable {
    /// The server's name for this visit.
    public var sessionID: String
    public var package: PhotoPackage
    public var people: Int
    public var language: Language

    public init(sessionID: String, package: PhotoPackage, people: Int, language: Language) {
        self.sessionID = sessionID
        self.package = package
        self.people = people
        self.language = language
    }
}
