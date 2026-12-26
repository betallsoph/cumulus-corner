public struct FrameChoice: Codable, Equatable, Sendable {
    /// `nil` until something is pressed; the first frame on the list counts until then.
    public var layoutID: String?
}
