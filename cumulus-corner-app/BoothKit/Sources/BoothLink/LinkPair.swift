import BoothCore
import CryptoKit
import Foundation

/// What the Mac of a booth and its iPad both know after pairing, and nobody else.
public struct LinkPair: Codable, Equatable, Sendable {
    /// Shown on the network, so the iPad finds its own booth. It says nothing about the key.
    public var id: String
    /// For the iPad, to say on the screen what it is looking for.
    public var booth: BoothIdentity
    var key: Data

    public init(id: String, booth: BoothIdentity, key: Data) {
        self.id = id
        self.booth = booth
        self.key = key
    }
}

/// The secret one end of the connection proves to know.
struct LinkKey: Equatable, Sendable {
    var name: String
    var secret: Data

    init(_ pair: LinkPair) {
        name = pair.id
        secret = pair.key
    }

    /// Six digits are few, so this key opens nothing but the pairing itself, for two minutes and
    /// a few tries. The key for later is made fresh, see `PairSecret`.
    init(code: String) {
        name = "pairing"
        secret = Data(
            HMAC<SHA256>.authenticationCode(
                for: Data("Cumulus Corner booth panel".utf8),
                using: SymmetricKey(data: Data(code.utf8))))
    }

    static let codeLength = 6

    static func newCode() -> String {
        var random = SystemRandomNumberGenerator()
        return (0..<codeLength).map { _ in String(Int.random(in: 0...9, using: &random)) }.joined()
    }
}

/// One side's half of a new key. Both sides end up with the same key, and somebody who recorded
/// everything that was sent and tried all codes later still does not have it.
struct PairSecret {
    private let secret = Curve25519.KeyAgreement.PrivateKey()

    var publicKey: Data { secret.publicKey.rawRepresentation }

    func key(with other: Data, id: String) throws -> Data {
        let other = try Curve25519.KeyAgreement.PublicKey(rawRepresentation: other)
        let key = try secret.sharedSecretFromKeyAgreement(with: other).hkdfDerivedSymmetricKey(
            using: SHA256.self, salt: Data(id.utf8),
            sharedInfo: Data("Cumulus Corner booth panel".utf8), outputByteCount: 32)
        return key.withUnsafeBytes { Data($0) }
    }
}
