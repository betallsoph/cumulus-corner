import Foundation
import Synchronization
@testable import BoothServer

/// Answers calls inside the test process. Every test has an address of its own, so tests can run
/// side by side.
final class FakeGateway: URLProtocol, @unchecked Sendable {
    struct Answer: Sendable {
        /// `nil`: the connection drops.
        var status: Int?
        var body = "{}"
        var headers: [String: String] = [:]

        static let dropped = Answer(status: nil)

        static func no(_ status: Int, _ code: String, headers: [String: String] = [:]) -> Answer {
            Answer(
                status: status, body: #"{"error":{"code":"\#(code)","message":"no"}}"#,
                headers: headers)
        }
    }

    struct Call: Sendable {
        var method: String
        var path: String
        var query: [String: String]
        var headers: [String: String]
        var body: Data

        /// Without spaces, and with the names in order, so it can be compared.
        var json: String {
            guard let value = try? JSONSerialization.jsonObject(with: body),
                let text = try? JSONSerialization.data(
                    withJSONObject: value, options: [.sortedKeys, .withoutEscapingSlashes])
            else { return "not JSON" }
            return String(decoding: text, as: UTF8.self)
        }
    }

    private struct Script: Sendable {
        var answers: [Answer]
        var calls: [Call] = []
    }

    private static let scripts = Mutex<[String: Script]>([:])

    /// A client whose calls get these answers, one after the other.
    static func client(_ answers: Answer...) throws -> (GatewayClient, host: String) {
        let host = "\(UUID().uuidString.lowercased()).test"
        scripts.withLock { $0[host] = Script(answers: answers) }
        let configuration = URLSessionConfiguration.ephemeral
        configuration.protocolClasses = [FakeGateway.self]
        let settings = try BoothSettings.parse(
            Data(#"{"gateway":"http://\#(host)","deviceKey":"ccd_secret","booth":1}"#.utf8))
        return (GatewayClient(settings, session: URLSession(configuration: configuration)), host)
    }

    static func calls(to host: String) -> [Call] {
        scripts.withLock { $0[host]?.calls ?? [] }
    }

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        guard let url = request.url, let host = url.host() else { return }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let call = Call(
            method: request.httpMethod ?? "", path: url.path(),
            query: Dictionary(items.map { ($0.name, $0.value ?? "") }) { first, _ in first },
            headers: request.allHTTPHeaderFields ?? [:], body: Self.body(of: request))
        let answer = Self.scripts.withLock { scripts -> Answer? in
            guard var script = scripts[host], !script.answers.isEmpty else { return nil }
            script.calls.append(call)
            let answer = script.answers.removeFirst()
            scripts[host] = script
            return answer
        }
        guard let status = answer?.status,
            let response = HTTPURLResponse(
                url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: answer?.headers)
        else {
            client?.urlProtocol(self, didFailWithError: URLError(.networkConnectionLost))
            return
        }
        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: Data((answer?.body ?? "").utf8))
        client?.urlProtocolDidFinishLoading(self)
    }

    /// The system hands the body over as a stream.
    private static func body(of request: URLRequest) -> Data {
        if let body = request.httpBody { return body }
        guard let stream = request.httpBodyStream else { return Data() }
        stream.open()
        defer { stream.close() }
        let size = 64 * 1024
        var part = [UInt8](repeating: 0, count: size)
        var body = Data()
        while true {
            let count = stream.read(&part, maxLength: size)
            guard count > 0 else { return body }
            body.append(contentsOf: part[0..<count])
        }
    }
}
