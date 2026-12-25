/// The steps of one live picture on the GPU, in order.
public enum LiveStage: Int, CaseIterable, Sendable {
    /// Camera colors and mask become people without a background.
    case cutout
    /// Smaller copies of the people, for shadow, edge light and average color.
    case copies
    /// People, shadow and light go into the scene.
    case compose
    /// Color grade, film grain and the like.
    case effects
    /// Up to the size of a 5K screen.
    case upscale
    /// Down to the window.
    case show
}

public struct LiveReport: Sendable {
    /// Milliseconds of every stage, in the order of `LiveStage`.
    public let stages: [Double]
    /// Milliseconds from the first stage to the last.
    public var total: Double { stages.reduce(0, +) }
}
