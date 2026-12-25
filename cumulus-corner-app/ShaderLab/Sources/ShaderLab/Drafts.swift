import BoothRender
import Foundation

enum Drafts {
    /// The folder in the repository, found from where this file was compiled.
    static let folder = URL(filePath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .appending(path: "Drafts")

    enum Problem: Error, Equatable {
        case emptyName
        case taken(String)
    }

    /// "Nắng chiều" becomes the folder `NangChieu`.
    static func folderName(for name: String) -> String {
        name.replacing("đ", with: "d").replacing("Đ", with: "D")
            .folding(options: .diacriticInsensitive, locale: Locale(identifier: "en"))
            .split { !($0.isASCII && ($0.isLetter || $0.isNumber)) }
            .map { $0.prefix(1).uppercased() + $0.dropFirst() }
            .joined()
    }

    /// Makes a folder with two files that work right away. Never touches an existing folder.
    static func create(_ name: String, in parent: URL = folder) throws -> EffectFiles {
        let word = folderName(for: name)
        guard !word.isEmpty else { throw Problem.emptyName }
        let files = EffectFiles(folder: parent.appending(path: word))
        // macOS treats `Grain` and `grain` as the same folder, and so does this check.
        guard !FileManager.default.fileExists(atPath: files.folder.path) else {
            throw Problem.taken(word)
        }
        let quoted = String(decoding: try JSONEncoder().encode(name), as: UTF8.self)
        try FileManager.default.createDirectory(at: files.folder, withIntermediateDirectories: false)
        try shader(word).write(to: files.shader, atomically: true, encoding: .utf8)
        try info(id: word.lowercased(), quotedName: quoted)
            .write(to: files.info, atomically: true, encoding: .utf8)
        return files
    }

    private static func info(id: String, quotedName: String) -> String {
        """
        {
          "format": 1,
          "id": "\(id)",
          "version": 1,
          "name": { "vi": \(quotedName), "en": \(quotedName) },
          "sliders": [
            { "id": "light", "name": { "vi": "Độ sáng", "en": "Light" }, "min": 0, "max": 2, "default": 1.2 }
          ]
        }

        """
    }

    private static func shader(_ word: String) -> String {
        """
        // One line per slider, in the same order as in \(word).json.
        struct Sliders {
            float light;
        };

        // Runs once for every pixel of the picture.
        kernel void effect(texture2d<float> source [[texture(0)]],
                           texture2d<float, access::write> result [[texture(1)]],
                           constant Common &common [[buffer(0)]],
                           constant Sliders &sliders [[buffer(1)]],
                           uint2 pixel [[thread_position_in_grid]]) {
            // x is red, y is green, z is blue.
            float3 color = source.read(pixel).rgb;

            // Change something here, then save.
            color = color * sliders.light;

            result.write(float4(color, 1), pixel);
        }

        """
    }
}
