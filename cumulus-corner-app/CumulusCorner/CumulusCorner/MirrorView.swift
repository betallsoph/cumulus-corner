import AppKit
import CoreVideo
import SwiftUI

/// The live picture, flipped left to right like a mirror and filling its space.
struct MirrorView: NSViewRepresentable {
    let studio: Studio

    func makeNSView(context: Context) -> MirrorNSView {
        let view = MirrorNSView()
        studio.mirror = view
        return view
    }

    func updateNSView(_ view: MirrorNSView, context: Context) {}
}

final class MirrorNSView: NSView {
    private let picture = CALayer()

    override init(frame: NSRect) {
        super.init(frame: frame)
        wantsLayer = true
        layer?.masksToBounds = true
        layer?.backgroundColor = .black
        picture.contentsGravity = .resizeAspectFill
        picture.setAffineTransform(CGAffineTransform(scaleX: -1, y: 1))
        layer?.addSublayer(picture)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("not used") }

    override func layout() {
        super.layout()
        withoutAnimation {
            picture.bounds = CGRect(origin: .zero, size: bounds.size)
            picture.position = CGPoint(x: bounds.midX, y: bounds.midY)
        }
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
