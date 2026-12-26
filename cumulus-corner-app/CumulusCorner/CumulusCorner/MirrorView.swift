import AppKit
import BoothDesign
import BoothRender
import CoreVideo
import SwiftUI

/// The live picture like a mirror, filling its space: the camera's own, or the one with a scene.
struct MirrorView: NSViewRepresentable {
    let studio: Studio
    @Environment(\.screenScale) private var screenScale

    func makeNSView(context: Context) -> MirrorNSView {
        let view = MirrorNSView(stage: studio.stage)
        studio.mirror = view
        return view
    }

    func updateNSView(_ view: MirrorNSView, context: Context) {
        view.screenScale = screenScale
    }
}

final class MirrorNSView: NSView {
    private let picture = CALayer()
    private let stage: SceneStage?

    /// The scene lies over the plain picture.
    var showsScene = false {
        didSet { withoutAnimation { stage?.screen.layer.isHidden = !showsScene } }
    }

    /// The view does not know how much larger it is drawn than it was laid out.
    var screenScale: CGFloat = 1 {
        didSet { if screenScale != oldValue { needsLayout = true } }
    }

    init(stage: SceneStage?) {
        self.stage = stage
        super.init(frame: .zero)
        wantsLayer = true
        layer?.masksToBounds = true
        layer?.backgroundColor = .black
        picture.contentsGravity = .resizeAspectFill
        picture.setAffineTransform(CGAffineTransform(scaleX: -1, y: 1))
        layer?.addSublayer(picture)
        if let stage {
            stage.screen.layer.isHidden = true
            layer?.addSublayer(stage.screen.layer)
        }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not used") }

    override func layout() {
        super.layout()
        withoutAnimation {
            picture.bounds = CGRect(origin: .zero, size: bounds.size)
            picture.position = CGPoint(x: bounds.midX, y: bounds.midY)
            stage?.screen.layer.frame = bounds
            stage?.screen.resize(
                to: bounds.size, scale: (window?.backingScaleFactor ?? 2) * screenScale)
        }
    }

    override func viewDidChangeBackingProperties() {
        super.viewDidChangeBackingProperties()
        needsLayout = true
    }

    func show(_ buffer: CVPixelBuffer) {
        withoutAnimation {
            picture.contents = CVPixelBufferGetIOSurface(buffer)?.takeUnretainedValue()
        }
    }

    private func withoutAnimation(_ change: () -> Void) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        change()
        CATransaction.commit()
    }
}
