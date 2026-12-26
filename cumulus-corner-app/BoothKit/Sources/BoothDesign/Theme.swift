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
    public static let red700 = Color(red: 185 / 255, green: 28 / 255, blue: 28 / 255)
    public static let zinc100 = Color(red: 244 / 255, green: 244 / 255, blue: 245 / 255)
    public static let zinc200 = Color(red: 228 / 255, green: 228 / 255, blue: 231 / 255)
    public static let zinc500 = Color(red: 113 / 255, green: 113 / 255, blue: 122 / 255)

    public static let border: CGFloat = 2
    public static let buttonRadius: CGFloat = 6
    public static let cardRadius: CGFloat = 8
    public static let buttonHeight: CGFloat = 64
}
