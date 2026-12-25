// swift-tools-version: 6.4

import PackageDescription

// A place to try shaders. It never goes into a booth, and the booth app never depends on it.
let package = Package(
    name: "ShaderLab",
    platforms: [.macOS(.v27)],
    dependencies: [.package(path: "../BoothKit")],
    targets: [
        .executableTarget(
            name: "ShaderLab",
            dependencies: [.product(name: "BoothRender", package: "BoothKit")],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(name: "ShaderLabTests", dependencies: ["ShaderLab"]),
    ],
    swiftLanguageModes: [.v6]
)
