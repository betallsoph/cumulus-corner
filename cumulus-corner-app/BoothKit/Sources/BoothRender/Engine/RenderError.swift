import Foundation

public enum RenderError: Error, Equatable {
    /// This machine cannot run Metal 4. There is no older path on purpose.
    case noMetal4
    case unknownFormat(Int)
    /// Where the `.json` file is wrong.
    case badInfo(String)
    /// What the compiler said, line numbers as in the `.metal` file.
    case shader([Problem])
    /// The shader has no kernel named `effect`.
    case noKernel
    /// `struct Sliders` in the shader and the list in the `.json` file differ in length.
    case sliderCount(shader: Int, info: Int)
    case picture
    /// What stands in front of the people has another shape than the scene.
    case frontShape
    case gpu(String)

    public struct Problem: Equatable, Sendable {
        /// Missing when the mistake is not in the effect's own file.
        public var line: Int?
        public var text: String
    }

    /// Reads lines like `Grain.metal:12:5: error: use of undeclared identifier 'x'`.
    static func shader(message: String, file: String) -> RenderError {
        let pattern = /^(.+?):(\d+):\d+: (?:fatal )?error: (.+)$/.anchorsMatchLineEndings()
        let problems = message.matches(of: pattern).map { match in
            Problem(line: match.1 == file ? Int(match.2) : nil, text: String(match.3))
        }
        return .shader(problems.isEmpty ? [Problem(line: nil, text: message)] : problems)
    }
}
