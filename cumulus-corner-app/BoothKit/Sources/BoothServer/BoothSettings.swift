import BoothCore
import Foundation

public enum SettingsError: Error, Equatable {
    /// Not a JSON file with the expected kinds of values.
    case unreadable
    case unknownFormat(Int)
    /// The name of the field, never what is in it.
    case badField(String)
}

/// What one booth has to know about its shop. It comes from `booth.json`, so another shop or
/// another booth needs no other app.
public struct BoothSettings: Equatable, Sendable {
    /// The shop server, for example `http://192.168.1.10:8080`.
    public var gateway: URL
    /// Only for the screens. The server knows the booth by its key.
    public var booth: BoothIdentity
    /// The start of the address behind the QR code. `nil` until the shop has one.
    public var downloadPage: URL?
    var key: DeviceKey

    public static let fileName = "booth.json"
    static let format = 1

    /// The settings in the app's own folder. `nil` when there is no file.
    public static func read(in folder: URL = .applicationSupportDirectory) throws -> BoothSettings? {
        let file = folder.appending(path: fileName)
        guard FileManager.default.fileExists(atPath: file.path) else { return nil }
        guard let json = try? Data(contentsOf: file) else { throw SettingsError.unreadable }
        return try parse(json)
    }

    static func parse(_ json: Data) throws -> BoothSettings {
        struct File: Decodable {
            var format: Int?
            var gateway: String?
            var deviceKey: String?
            var booth: Int?
            var downloadPage: String?
        }
        // The decoder's own error could repeat a part of the file, and the key is in there.
        guard let file = try? JSONDecoder().decode(File.self, from: json) else {
            throw SettingsError.unreadable
        }
        if let found = file.format, found != format { throw SettingsError.unknownFormat(found) }
        guard let gateway = file.gateway.flatMap(webAddress) else {
            throw SettingsError.badField("gateway")
        }
        guard let key = file.deviceKey, !key.isEmpty, !key.contains(where: \.isWhitespace) else {
            throw SettingsError.badField("deviceKey")
        }
        guard let number = file.booth, number > 0 else { throw SettingsError.badField("booth") }
        var page: URL?
        if let text = file.downloadPage {
            guard let address = webAddress(text) else { throw SettingsError.badField("downloadPage") }
            page = address
        }
        return BoothSettings(
            gateway: gateway, booth: BoothIdentity(number: number), downloadPage: page,
            key: DeviceKey(text: key))
    }

    private static func webAddress(_ text: String) -> URL? {
        guard let url = URL(string: text), let scheme = url.scheme, ["http", "https"].contains(scheme),
            url.host()?.isEmpty == false
        else { return nil }
        return url
    }

    /// What the QR code of one visit says.
    public func downloadLink(for code: String) -> String? {
        downloadPage?.appending(path: "s/\(code)").absoluteString
    }
}

/// Printing it, for example into a log, shows nothing.
struct DeviceKey: Equatable, Sendable, CustomStringConvertible, CustomDebugStringConvertible,
    CustomReflectable
{
    let text: String

    var description: String { "(hidden)" }
    var debugDescription: String { description }
    var customMirror: Mirror { Mirror(self, children: [:]) }
}
