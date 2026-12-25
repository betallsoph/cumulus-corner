import CoreGraphics
import Metal
import QuartzCore

/// The place on screen the live picture is drawn into. The view sizes it on the main thread,
/// `LivePath` draws into it from its own; Core Animation allows that.
public final class LiveScreen: @unchecked Sendable {
    public let layer = CAMetalLayer()

    public init() {
        layer.device = MTLCreateSystemDefaultDevice()
        layer.pixelFormat = Picture.format
        layer.colorspace = Picture.colorSpace
        // A compute function writes into it.
        layer.framebufferOnly = false
        layer.isOpaque = true
    }

    /// Follows the size of the view.
    public func resize(to points: CGSize, scale: CGFloat) {
        guard points.width >= 1, points.height >= 1 else { return }
        layer.contentsScale = scale
        layer.drawableSize = CGSize(
            width: (points.width * scale).rounded(), height: (points.height * scale).rounded())
    }
}
