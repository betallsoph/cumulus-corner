import Foundation

public enum LinkError: Error, Equatable {
    /// The other side is gone, or nobody was there in time.
    case closed
    /// The other side does not know the key: a wrong code, or another pair of devices.
    case wrongKey
    /// Something that is no message.
    case broken
}

/// One connection between the Mac of a booth and its iPad. The real one is `WireChannel`; tests
/// use one that stays in memory.
public protocol LinkChannel: AnyObject, Sendable {
    /// Goes out in the order of the calls. A channel that broke says so in `receive`.
    func send(_ data: Data)
    /// The next message, waiting for it if need be. Never called twice at the same time.
    func receive() async throws -> Data
    func close()
}
