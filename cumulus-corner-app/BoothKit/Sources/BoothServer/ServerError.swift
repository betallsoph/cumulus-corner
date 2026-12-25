import Foundation

/// Everything that can go wrong with a call. No case holds an address, a ticket code or a key, so
/// each can be written to the log.
public enum ServerError: Error, Equatable, Sendable {
    /// No network, no answer in time, or the service behind the gateway is not running. Worth
    /// another try.
    case noAnswer
    /// The key is not known, or the server has no number for this booth. Staff must fix it.
    case notAllowed
    /// Wrong, used or expired.
    case ticketNotUsable
    case tooManyAttempts(seconds: Int)
    /// A package this version of the app does not know.
    case unknownPackage
    /// The same call would get the same no. The word is the server's error code.
    case refused(String)
    /// The answer has another form than the contract says.
    case badAnswer

    init(status: Int, body: Data, retryAfter: String?) {
        struct Body: Decodable {
            struct Problem: Decodable { var code: String }
            var error: Problem
        }
        let code = (try? JSONDecoder().decode(Body.self, from: body))?.error.code
        switch status {
        case 401, 403: self = .notAllowed
        case 404 where code == "ticket_not_usable": self = .ticketNotUsable
        case 429 where code == "too_many_attempts":
            self = .tooManyAttempts(seconds: max(1, retryAfter.flatMap { Int($0) } ?? 300))
        case 400, 409, 410, 413: self = .refused(code ?? "http_\(status)")
        case 404:
            // Without a word of its own it comes from the gateway: the service is not there yet.
            if let code, code != "route_not_found" {
                self = .refused(code)
            } else {
                self = .noAnswer
            }
        default: self = .noAnswer
        }
    }
}

/// How long to wait before sending the same thing again: 1, 2, 5, 10 seconds, then always 10.
public enum Retry {
    public static func delay(afterFailures count: Int) -> Duration {
        let seconds = [1, 2, 5, 10]
        return .seconds(seconds[min(max(count, 1), seconds.count) - 1])
    }
}
