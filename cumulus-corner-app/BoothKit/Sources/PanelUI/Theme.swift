import CoreText
import SwiftUI

/// The look of the ticket page (web/customer-portal/pos, roomio-layout.css and global.css).
public enum Theme {
    /// Call once when the app starts, before any text is drawn.
    public static func loadFonts() {
        for name in ["Regular", "Medium", "Bold"] {
            guard
                let url = Bundle.module.url(
                    forResource: "GoogleSans-\(name)", withExtension: "otf", subdirectory: "Fonts")
            else { continue }
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }

    public static func text(_ size: CGFloat = 20) -> Font {
        .custom("GoogleSans-Regular", fixedSize: size)
    }

    public static func bold(_ size: CGFloat = 20) -> Font {
        .custom("GoogleSans-Bold", fixedSize: size)
    }

    public static let blue100 = Color(red: 219 / 255, green: 234 / 255, blue: 254 / 255)
    public static let blue200 = Color(red: 191 / 255, green: 219 / 255, blue: 254 / 255)
    public static let zinc100 = Color(red: 244 / 255, green: 244 / 255, blue: 245 / 255)
    public static let zinc200 = Color(red: 228 / 255, green: 228 / 255, blue: 231 / 255)
    public static let zinc500 = Color(red: 113 / 255, green: 113 / 255, blue: 122 / 255)

    public static let border: CGFloat = 2
    public static let buttonRadius: CGFloat = 6
    public static let cardRadius: CGFloat = 8
    public static let buttonHeight: CGFloat = 64
}

/// White or colored box with a black border and the hard shadow `2px 2px 0 -1px`.
struct Boxed: ViewModifier {
    var fill: Color
    var radius: CGFloat
    var isPressed = false

    func body(content: Content) -> some View {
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

public struct BoothButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    var fill: Color

    public init(fill: Color = Theme.blue200) {
        self.fill = fill
    }

    public func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.bold())
            .foregroundStyle(.black)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, minHeight: Theme.buttonHeight)
            .modifier(
                Boxed(fill: fill, radius: Theme.buttonRadius, isPressed: configuration.isPressed)
            )
            .contentShape(.rect)
            .compositingGroup()
            .opacity(isEnabled ? 1 : 0.5)
            .animation(.easeOut(duration: 0.08), value: configuration.isPressed)
    }
}
