/// How it is with the iPad inside the booth, for the big screen and for the clock.
public enum PanelStanding: Equatable, Sendable {
    /// It is there, or this booth has none and the panel is a window on the Mac.
    case here
    /// Lost for more than `longestSilence` seconds. Nobody can press anything, so time stands
    /// still until it is back.
    case away
    /// Its app is too old or too new for this one.
    case wrongVersion
    /// Staff are pairing an iPad, which needs this code.
    case pairing(String)

    /// The owner decided this on 23/12.
    public static let longestSilence = 3
}

/// The Mac gets a new app first and an iPad days later, so the Mac also understands the version
/// before its own.
public enum PanelVersion {
    /// Raise it with every change to `PanelCommand`, to `PanelState` or to anything inside them,
    /// and keep reading and writing the old form next to the new one until the next change.
    public static let current = 1

    public static func isUnderstood(_ panel: Int, by mac: Int = current) -> Bool {
        panel >= 1 && (panel == mac || panel == mac - 1)
    }
}
