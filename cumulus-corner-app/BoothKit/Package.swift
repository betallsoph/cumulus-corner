// swift-tools-version: 6.4

import PackageDescription

let screenSettings: [SwiftSetting] = [.defaultIsolation(MainActor.self)]

// One module per area. What a module may use is its `dependencies` list, nothing else.
// The map is in docs/plans/09-khung-app.en.md.
let package = Package(
    name: "BoothKit",
    platforms: [.macOS(.v27), .iOS(.v27)],
    products: [
        .library(name: "BoothCore", targets: ["BoothCore"]),
        .library(name: "BoothDesign", targets: ["BoothDesign"]),
        .library(name: "BoothScreens", targets: ["BoothScreens"]),
    ],
    targets: [
        // The core: no interface, camera, files, network or system clock.
        .target(name: "BoothCore"),
        // Colors, fonts, buttons. Knows nothing about steps or customers.
        .target(name: "BoothDesign", resources: [.copy("Fonts")], swiftSettings: screenSettings),
        // Every step, one folder each, for the panel and the big screen.
        .target(
            name: "BoothScreens",
            dependencies: ["BoothCore", "BoothDesign"],
            swiftSettings: screenSettings
        ),
        .testTarget(name: "BoothCoreTests", dependencies: ["BoothCore"]),
    ],
    swiftLanguageModes: [.v6]
)
