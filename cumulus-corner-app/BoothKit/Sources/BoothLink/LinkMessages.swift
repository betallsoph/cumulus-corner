import BoothCore
import Foundation

/// Which picture on the panel a file is for.
public enum PictureName: Codable, Hashable, Sendable {
    /// Numbered from 1.
    case photo(Int)
    case scene(String)
    case character(String)
    /// The bank transfer of this order.
    case payCode(String)
}

/// What the Mac tells the iPad.
enum ToPanel: Codable, Sendable {
    /// The first message, the answer to the iPad's own.
    case hello(version: Int)
    /// Everything the iPad has to show. `lastCommand` is the newest press the Mac knows, and a
    /// picture that is not in the list any more is thrown away.
    case state(PanelState, lastCommand: Int, pictures: [PictureName])
    case picture(PictureName, Data)
}

/// What the iPad tells the Mac.
enum ToMac: Codable, Sendable {
    /// The first message. `launch` is another one every time the iPad's app starts.
    case hello(version: Int, launch: String)
    case press(NumberedCommand)
}

/// Pairing, over a connection that only somebody with the code on the big screen can open. Any two
/// versions of the apps can pair, so these never change.
enum Pairing {
    /// Each side makes a new secret and shows the other one its public half.
    struct Request: Codable, Sendable {
        var publicKey: Data
    }
    struct Answer: Codable, Sendable {
        var publicKey: Data
        /// The new name of this pair.
        var id: String
        var booth: BoothIdentity
    }
    /// The iPad has kept the key, so the Mac may forget the last iPad.
    struct Done: Codable, Sendable {
        var isKept = true
    }
}
