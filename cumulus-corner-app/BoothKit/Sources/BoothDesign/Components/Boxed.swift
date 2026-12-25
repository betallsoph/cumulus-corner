import SwiftUI

/// White or colored box with a black border and the hard shadow `2px 2px 0 -1px`.
public struct Boxed: ViewModifier {
    private let fill: Color
    private let radius: CGFloat
    private let isPressed: Bool

    public init(fill: Color, radius: CGFloat, isPressed: Bool = false) {
        self.fill = fill
        self.radius = radius
        self.isPressed = isPressed
    }

    public func body(content: Content) -> some View {
        content
            .background(fill, in: .rect(cornerRadius: radius))
            .overlay {
                RoundedRectangle(cornerRadius: radius)
                    .strokeBorder(.black, lineWidth: Theme.border)
            }
            .background {
                if !isPressed {
                    RoundedRectangle(cornerRadius: radius)
                        .fill(.black)
                        .padding(1)
                        .offset(x: 2, y: 2)
                }
            }
            .offset(x: isPressed ? 1 : 0, y: isPressed ? 1 : 0)
    }
}

extension View {
    public func boxed(_ fill: Color = .white, radius: CGFloat = Theme.cardRadius) -> some View {
        modifier(Boxed(fill: fill, radius: radius))
    }
}
