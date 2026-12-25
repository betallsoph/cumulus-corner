import Foundation

/// The `.json` file next to a shader. Unknown fields are ignored, so an older app can read a
/// newer file.
public struct EffectInfo: Decodable, Equatable, Sendable {
    /// The newest shape of the file this app understands.
    public static let knownFormat = 1

    public struct Name: Decodable, Equatable, Sendable {
        public var vi: String
        public var en: String
    }

    public struct Slider: Decodable, Equatable, Identifiable, Sendable {
        public var id: String
        public var name: Name
        public var min: Float
        public var max: Float
        public var `default`: Float
    }

    /// Shape of the file.
    public var format: Int
    /// A fixed word that is saved and sent. It never changes, the names may.
    public var id: String
    /// Goes up when an effect used in booths gives a different result.
    public var version: Int
    public var name: Name
    /// In the same order as `struct Sliders` in the shader.
    public var sliders: [Slider]

    public var defaults: [Float] { sliders.map(\.default) }

    public init(json: Data) throws {
        struct Head: Decodable { var format: Int }
        do {
            let head = try JSONDecoder().decode(Head.self, from: json)
            guard head.format == Self.knownFormat else {
                throw RenderError.unknownFormat(head.format)
            }
            self = try JSONDecoder().decode(Self.self, from: json)
        } catch let error as DecodingError {
            throw RenderError.badInfo(Self.explain(error))
        }
        for slider in sliders
        where !(slider.min < slider.max && slider.min...slider.max ~= slider.default) {
            throw RenderError.badInfo("\(slider.id): min, max, default")
        }
        guard Set(sliders.map(\.id)).count == sliders.count else {
            throw RenderError.badInfo("sliders: id")
        }
    }

    /// Where in the file the mistake is, for example `sliders.0.max`.
    private static func explain(_ error: DecodingError) -> String {
        func path(_ keys: [any CodingKey]) -> String {
            keys.map { $0.intValue.map(String.init) ?? $0.stringValue }.joined(separator: ".")
        }
        switch error {
        case .keyNotFound(let key, let context): return path(context.codingPath + [key])
        case .typeMismatch(_, let context), .valueNotFound(_, let context):
            return path(context.codingPath)
        case .dataCorrupted(let context):
            let reason = (context.underlyingError as NSError?)?.userInfo[NSDebugDescriptionErrorKey]
            return reason.map { "\($0)" } ?? context.debugDescription
        @unknown default: return "\(error)"
        }
    }
}
