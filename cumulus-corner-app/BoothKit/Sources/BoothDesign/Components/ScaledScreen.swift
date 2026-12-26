import SwiftUI

/// Draws a screen at its real size and shrinks or grows it to fit the window.
public struct ScaledScreen<Content: View>: View {
    private let size: CGSize
    private let content: Content

    public init(_ size: CGSize, @ViewBuilder content: () -> Content) {
        self.size = size
        self.content = content()
    }

    public var body: some View {
        GeometryReader { window in
            let scale = min(window.size.width / size.width, window.size.height / size.height)
            content
                .environment(\.screenScale, scale)
                .frame(width: size.width, height: size.height)
                .scaleEffect(scale)
                .frame(width: window.size.width, height: window.size.height)
        }
        .background(.white)
        .environment(\.colorScheme, .light)
    }
}

extension EnvironmentValues {
    /// How much larger or smaller everything is drawn than it was laid out. A live picture needs
    /// this many times its own size in pixels to be sharp.
    @Entry public var screenScale: CGFloat = 1
}
