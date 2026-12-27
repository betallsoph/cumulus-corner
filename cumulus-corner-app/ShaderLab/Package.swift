// swift-tools-version: 6.4

import PackageDescription

// A place to try shaders and to measure the live picture. It never goes into a booth, and the
// booth app never depends on it.
let package = Package(
    name: "ShaderLab",
    platforms: [.macOS(.v27)],
    dependencies: [.package(path: "../BoothKit")],
    targets: [
        .executableTarget(
            name: "ShaderLab",
            dependencies: [
                .product(name: "BoothCamera", package: "BoothKit"),
                .product(name: "BoothCore", package: "BoothKit"),
                .product(name: "BoothFaces", package: "BoothKit"),
                .product(name: "BoothMatte", package: "BoothKit"),
                .product(name: "BoothMirror", package: "BoothKit"),
                .product(name: "BoothPoses", package: "BoothKit"),
                .product(name: "BoothRender", package: "BoothKit"),
                .product(name: "BoothScenes", package: "BoothKit"),
                .product(name: "BoothSheets", package: "BoothKit"),
            ],
            swiftSettings: [.defaultIsolation(MainActor.self)],
            // There is no app bundle, so the sentence macOS shows when it asks for the camera
            // goes into the program itself.
            linkerSettings: [
                .unsafeFlags([
                    "-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist",
                    "-Xlinker", "\(Context.packageDirectory)/Info.plist",
                ])
            ]
        ),
        .testTarget(name: "ShaderLabTests", dependencies: ["ShaderLab"]),
    ],
    swiftLanguageModes: [.v6]
)
