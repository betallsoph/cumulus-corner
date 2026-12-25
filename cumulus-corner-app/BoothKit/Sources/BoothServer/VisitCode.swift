import Foundation

/// The code of one visit, which opens the customers' photos. Nobody can guess it, and the booth
/// makes it without the network, so a print never waits for it.
public enum VisitCode {
    /// 16 bytes from the system's secure generator, as 22 characters that fit into an address.
    public static func make() -> String {
        var generator = SystemRandomNumberGenerator()
        return make(using: &generator)
    }

    static func make(using generator: inout some RandomNumberGenerator) -> String {
        let bytes = (0..<16).map { _ in UInt8.random(in: .min ... .max, using: &generator) }
        return Data(bytes).base64EncodedString()
            .replacing("+", with: "-").replacing("/", with: "_").replacing("=", with: "")
    }
}
