import Foundation

/// Where a device keeps the pair it belongs to: a file in the app's own space, like the booth's
/// key to the shop server. It never leaves the device, not even with a backup.
public struct PairFile: Sendable {
    public static let name = "panel.json"

    private let url: URL

    public init(in folder: URL = .applicationSupportDirectory) {
        url = folder.appending(path: Self.name)
    }

    /// `nil` when this device was never paired, or when the file cannot be read any more.
    public func read() -> LinkPair? {
        guard let file = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(LinkPair.self, from: file)
    }

    public func save(_ pair: LinkPair) throws {
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try JSONEncoder().encode(pair).write(to: url, options: .atomic)
        try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        var url = url
        try url.setResourceValues(values)
    }

    public func remove() {
        try? FileManager.default.removeItem(at: url)
    }
}
