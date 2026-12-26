public struct BackgroundChoice: Codable, Equatable, Sendable {
    /// `nil` keeps the booth's own backdrop.
    public var sceneID: String?
    /// Off until somebody asks for it: a face is not changed behind anybody's back.
    public var smoothsSkin = false
}
