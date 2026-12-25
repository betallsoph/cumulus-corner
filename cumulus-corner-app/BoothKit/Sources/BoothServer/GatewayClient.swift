import Foundation

/// Calls the shop gateway. It never writes to the log: an address can hold the code that opens a
/// customer's photos.
public struct GatewayClient: Sendable {
    private let gateway: URL
    private let key: DeviceKey
    private let session: URLSession

    public init(_ settings: BoothSettings, session: URLSession = GatewayClient.newSession()) {
        gateway = settings.gateway
        key = settings.key
        self.session = session
    }

    /// Keeps nothing on disk, because of the same codes.
    public static func newSession() -> URLSession {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: configuration)
    }

    struct Content {
        var type: String
        var data: Data

        static func json(_ value: some Encodable) throws -> Content {
            Content(type: "application/json", data: try JSONEncoder().encode(value))
        }
    }

    /// The body of a good answer. Everything else is a `ServerError`.
    @discardableResult
    func call(
        _ method: String, _ path: String, query: [URLQueryItem] = [], content: Content? = nil,
        seconds: TimeInterval = 10
    ) async throws -> Data {
        var url = gateway.appending(path: path)
        if !query.isEmpty { url.append(queryItems: query) }
        var request = URLRequest(url: url, timeoutInterval: seconds)
        request.httpMethod = method
        request.setValue("Device \(key.text)", forHTTPHeaderField: "Authorization")
        if let content {
            request.httpBody = content.data
            request.setValue(content.type, forHTTPHeaderField: "Content-Type")
        }
        // The system's own error holds the address, so it goes no further than this.
        guard let (body, response) = try? await session.data(for: request),
            let answer = response as? HTTPURLResponse
        else { throw ServerError.noAnswer }
        guard (200..<300).contains(answer.statusCode) else {
            throw ServerError(
                status: answer.statusCode, body: body,
                retryAfter: answer.value(forHTTPHeaderField: "Retry-After"))
        }
        return body
    }

    func read<Answer: Decodable>(_ type: Answer.Type, from body: Data) throws -> Answer {
        do {
            return try JSONDecoder().decode(type, from: body)
        } catch {
            throw ServerError.badAnswer
        }
    }
}
