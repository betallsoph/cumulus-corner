import Foundation
import Testing

/// Keeps the module map true: every module, and every import it may have. A new module or a new
/// import fails here until it is added on purpose.
struct ImportTests {
    static let allowed: [String: Set<String>] = [
        "BoothCamera": [
            "AVFoundation", "CoreGraphics", "CoreVideo", "Foundation", "ImageIO", "QuartzCore",
            "Synchronization", "UniformTypeIdentifiers",
        ],
        "BoothCore": ["Observation"],
        "BoothDesign": ["CoreText", "SwiftUI"],
        "BoothFaces": ["BoothMatte", "BoothRender", "CoreGraphics", "CoreVideo", "Vision"],
        "BoothLink": [
            "BoothCore", "CoreGraphics", "CryptoKit", "Foundation", "ImageIO", "Network",
            "Observation", "Security", "UniformTypeIdentifiers", "os",
        ],
        "BoothMatte": ["CoreVideo", "Synchronization", "Vision"],
        "BoothMirror": [
            "BoothCamera", "BoothFaces", "BoothMatte", "BoothRender", "CoreGraphics", "CoreImage",
            "CoreVideo", "QuartzCore", "Synchronization", "os",
        ],
        "BoothPanel": [
            "BoothCore", "BoothDesign", "BoothLink", "BoothScreens", "SwiftUI", "UIKit",
        ],
        "BoothPoses": ["BoothCore", "BoothMatte", "CoreVideo", "Vision"],
        "BoothRender": ["CoreGraphics", "CoreVideo", "Foundation", "Metal", "MetalFX", "QuartzCore"],
        "BoothScenes": ["BoothCore", "CoreGraphics", "Foundation", "ImageIO"],
        "BoothScreens": ["BoothDesign", "BoothCore", "Observation", "SwiftUI"],
        "BoothServer": ["BoothCore", "Foundation"],
        "BoothSheets": [
            "AVFoundation", "BoothCore", "CoreGraphics", "CoreImage", "CoreMedia", "CoreVideo",
            "Foundation", "ImageIO", "UniformTypeIdentifiers", "VideoToolbox",
        ],
        "BoothStore": ["Foundation", "SwiftData"],
    ]

    static let sources = URL(filePath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .appending(path: "Sources")

    @Test func everyModuleIsOnTheMap() throws {
        let folders = try FileManager.default.contentsOfDirectory(atPath: Self.sources.path)
            .filter { !$0.hasPrefix(".") }
        #expect(Set(folders) == Set(Self.allowed.keys))
    }

    @Test(arguments: allowed.keys.sorted())
    func modulesImportOnlyWhatTheMapAllows(module: String) throws {
        let folder = Self.sources.appending(path: module)
        let files = try #require(FileManager.default.enumerator(at: folder, includingPropertiesForKeys: nil))
        var checked = 0
        for case let file as URL in files where file.pathExtension == "swift" {
            checked += 1
            for line in try String(contentsOf: file, encoding: .utf8).split(separator: "\n") {
                guard let found = line.firstMatch(of: /^\s*(?:@\w+\s+|public\s+|internal\s+)*import\s+(?:struct\s+|class\s+|enum\s+|func\s+)?(\w+)/)
                else { continue }
                let name = String(found.1)
                #expect(
                    Self.allowed[module]?.contains(name) == true,
                    "\(module) may not import \(name): \(file.lastPathComponent)")
            }
        }
        #expect(checked > 0)
    }
}
