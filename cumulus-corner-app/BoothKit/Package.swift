// swift-tools-version: 6.4

import PackageDescription

let package = Package(
    name: "BoothKit",
    platforms: [.macOS(.v27), .iOS(.v27)],
    products: [
        .library(name: "BoothKit", targets: ["BoothKit"]),
        .library(name: "PanelUI", targets: ["PanelUI"]),
    ],
    targets: [
        // The core: no interface, camera, files, network or system clock.
        .target(name: "BoothKit"),
        // Panel screens, shared by the window on the Mac and the iPad app.
        .target(
            name: "PanelUI",
            dependencies: ["BoothKit"],
            resources: [.copy("Fonts")],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(name: "BoothKitTests", dependencies: ["BoothKit"]),
    ],
    swiftLanguageModes: [.v6]
)
