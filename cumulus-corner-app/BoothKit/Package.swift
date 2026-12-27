// swift-tools-version: 6.4

import PackageDescription

let screenSettings: [SwiftSetting] = [.defaultIsolation(MainActor.self)]

// One module per area. What a module may use is its `dependencies` list, nothing else.
// The map is in docs/plans/09-khung-app.en.md.
let package = Package(
    name: "BoothKit",
    platforms: [.macOS(.v27), .iOS(.v27)],
    products: [
        .library(name: "BoothCamera", targets: ["BoothCamera"]),
        .library(name: "BoothCore", targets: ["BoothCore"]),
        .library(name: "BoothDesign", targets: ["BoothDesign"]),
        .library(name: "BoothFaces", targets: ["BoothFaces"]),
        .library(name: "BoothLink", targets: ["BoothLink"]),
        .library(name: "BoothMatte", targets: ["BoothMatte"]),
        .library(name: "BoothMirror", targets: ["BoothMirror"]),
        .library(name: "BoothPanel", targets: ["BoothPanel"]),
        .library(name: "BoothPoses", targets: ["BoothPoses"]),
        .library(name: "BoothScenes", targets: ["BoothScenes"]),
        .library(name: "BoothScreens", targets: ["BoothScreens"]),
        .library(name: "BoothRender", targets: ["BoothRender"]),
        .library(name: "BoothServer", targets: ["BoothServer"]),
        .library(name: "BoothSheets", targets: ["BoothSheets"]),
        .library(name: "BoothStore", targets: ["BoothStore"]),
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
        // The Metal 4 picture path. Shaders are compiled from their text while running, so they are
        // copied as plain files and nobody needs the separate Metal Toolchain download.
        .target(name: "BoothRender", resources: [.copy("Shared"), .copy("Live/Live.metal")]),
        // The camera, real and fake.
        .target(name: "BoothCamera"),
        // Finds the faces in a picture, for smoothing their skin.
        .target(name: "BoothFaces", dependencies: ["BoothMatte", "BoothRender"]),
        // Joins the Mac of a booth and its iPad: finding each other, pairing, messages.
        .target(name: "BoothLink", dependencies: ["BoothCore"]),
        // Finds the people in a picture.
        .target(name: "BoothMatte"),
        // The app on the iPad: pairing, and the panel of `BoothScreens` with what the Mac says.
        .target(
            name: "BoothPanel",
            dependencies: ["BoothCore", "BoothDesign", "BoothLink", "BoothScreens"],
            swiftSettings: screenSettings
        ),
        // Finds where the arms of the people are.
        .target(name: "BoothPoses", dependencies: ["BoothCore", "BoothMatte"]),
        // Camera, people and scene joined: the mirror, and the same for a photo.
        .target(name: "BoothMirror", dependencies: ["BoothCamera", "BoothFaces", "BoothMatte", "BoothRender"]),
        // The scenes behind the customers and the characters next to them.
        .target(name: "BoothScenes", dependencies: ["BoothCore"]),
        // Everything made from the photos: the sheet to print, and the files to download.
        .target(name: "BoothSheets", dependencies: ["BoothCore"], resources: [.copy("Layouts")]),
        // The files of one visit, where it stands, and what is still to be sent.
        .target(name: "BoothStore"),
        // Calls the shop server: tickets, extras, prints, digital files.
        .target(name: "BoothServer", dependencies: ["BoothCore"]),
        .testTarget(name: "BoothCameraTests", dependencies: ["BoothCamera"]),
        .testTarget(name: "BoothCoreTests", dependencies: ["BoothCore"]),
        .testTarget(name: "BoothFacesTests", dependencies: ["BoothFaces"]),
        .testTarget(name: "BoothLinkTests", dependencies: ["BoothLink"]),
        .testTarget(name: "BoothMatteTests", dependencies: ["BoothMatte"]),
        .testTarget(name: "BoothMirrorTests", dependencies: ["BoothMirror"]),
        .testTarget(name: "BoothPosesTests", dependencies: ["BoothPoses"]),
        .testTarget(name: "BoothRenderTests", dependencies: ["BoothRender"]),
        .testTarget(name: "BoothScenesTests", dependencies: ["BoothScenes"]),
        .testTarget(name: "BoothServerTests", dependencies: ["BoothServer"]),
        .testTarget(name: "BoothSheetsTests", dependencies: ["BoothSheets"]),
        .testTarget(name: "BoothStoreTests", dependencies: ["BoothStore"]),
    ],
    swiftLanguageModes: [.v6]
)
