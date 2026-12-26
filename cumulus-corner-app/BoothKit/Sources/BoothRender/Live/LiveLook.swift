/// How people sit in the scene. Every number from 0 to 1, except `grow` from -1 to 1.
public struct LiveLook: Equatable, Sendable {
    /// How soft the edge of a person is.
    public var edge: Float = 0.6
    /// Moves the edge out (above 0) or in (below 0).
    public var grow: Float = 0
    /// How much people take over the light of the scene.
    public var match: Float = 0.5
    /// Light of the scene that wraps around the edge.
    public var rim: Float = 0.4
    /// How dark the shadow behind people is.
    public var shadow: Float = 0.4
    /// How much the skin of faces is smoothed. At 0 the picture is not touched.
    public var skin: Float = 0
    /// Customers see themselves like in a mirror.
    public var mirrored = true

    public init() {}
}
