import AppKit
import BoothRender
import SwiftUI

/// Puts the live picture into a window.
struct LiveScreenView: NSViewRepresentable {
    let screen: LiveScreen

    func makeNSView(context: Context) -> Host { Host(screen) }
    func updateNSView(_ view: Host, context: Context) {}

    final class Host: NSView {
        private let screen: LiveScreen

        init(_ screen: LiveScreen) {
            self.screen = screen
            super.init(frame: .zero)
            layer = screen.layer
            wantsLayer = true
        }

        @available(*, unavailable)
        required init?(coder: NSCoder) { fatalError("Only made in code") }

        override func layout() {
            super.layout()
            fit()
        }

        override func viewDidChangeBackingProperties() {
            super.viewDidChangeBackingProperties()
            fit()
        }

        private func fit() {
            screen.resize(to: bounds.size, scale: window?.backingScaleFactor ?? 2)
        }
    }
}
