import BoothCore
import Foundation
import Network

/// How the iPad gets to the Mac of its booth. The real one is `BonjourFinder`.
protocol LinkFinder: Sendable {
    /// One try. Throws when the booth is not there or the key is not the right one.
    func connect(
        to name: String, of service: String, key: LinkKey, within limit: Duration
    ) async throws -> any LinkChannel
    /// The names of the booths that are pairing right now, every time that list changes.
    func pairingBooths() -> AsyncStream<[String]>
}

struct BonjourFinder: LinkFinder {
    func connect(
        to name: String, of service: String, key: LinkKey, within limit: Duration
    ) async throws -> any LinkChannel {
        let endpoint = NWEndpoint.service(name: name, type: service, domain: "local.", interface: nil)
        let channel = WireChannel(to: endpoint, key: key)
        try await channel.open(within: limit)
        return channel
    }

    func pairingBooths() -> AsyncStream<[String]> {
        AsyncStream { names in
            let browser = NWBrowser(
                for: .bonjour(type: LinkService.pairing, domain: nil), using: .tcp)
            browser.browseResultsChangedHandler = { found, _ in
                let booths = found.compactMap {
                    if case .service(let name, _, _, _) = $0.endpoint { name } else { nil }
                }
                names.yield(Array(Set(booths)).sorted())
            }
            names.onTermination = { _ in browser.cancel() }
            browser.start(queue: DispatchQueue(label: "booth-finder"))
        }
    }
}
