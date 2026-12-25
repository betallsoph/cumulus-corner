import BoothMatte

/// A measuring run nobody has to click through, so every machine is measured the same way:
/// `ShaderLab --mirror=120` takes every level for 120 seconds, `--mirror=1200,balanced` only one.
nonisolated struct MirrorRun: Equatable, Sendable {
    let seconds: Double
    let levels: [VisionMatte.Level]

    /// Nothing when the option is missing or not understood.
    init?(_ arguments: [String]) {
        // One word, because macOS takes a loose word after an option for a file to open.
        let option = "--mirror="
        guard let text = arguments.first(where: { $0.hasPrefix(option) }) else { return nil }
        let parts = text.dropFirst(option.count).split(separator: ",").map { String($0) }
        guard let first = parts.first, let seconds = Double(first), seconds >= 1 else { return nil }
        let levels = parts.dropFirst().compactMap { VisionMatte.Level(rawValue: $0) }
        guard levels.count == parts.count - 1 else { return nil }
        self.seconds = seconds
        self.levels = levels.isEmpty ? VisionMatte.Level.allCases : levels
    }
}
