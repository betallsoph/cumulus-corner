import Metal

/// A compiled effect, ready to run.
public struct Effect {
    public let info: EffectInfo
    let pipeline: any MTLComputePipelineState
}

/// One effect folder on disk: `Grain/Grain.metal` and `Grain/Grain.json`.
public struct EffectFiles: Hashable, Sendable {
    public let folder: URL

    public init(folder: URL) {
        self.folder = folder
    }

    public var name: String { folder.lastPathComponent }
    public var shader: URL { folder.appending(path: "\(name).metal") }
    public var info: URL { folder.appending(path: "\(name).json") }

    /// Every folder that has both files, by name.
    public static func all(in parent: URL) -> [EffectFiles] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: parent.path)) ?? []
        return names.sorted().map { EffectFiles(folder: parent.appending(path: $0)) }.filter {
            FileManager.default.fileExists(atPath: $0.shader.path)
                && FileManager.default.fileExists(atPath: $0.info.path)
        }
    }
}
