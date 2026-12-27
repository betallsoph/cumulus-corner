import CoreGraphics
import CoreVideo
import Foundation
import Metal
import Testing
@testable import BoothRender

/// The text of our shaders, checked on any Mac that has a GPU, also GitHub's.
@Suite(.enabled(if: MTLCreateSystemDefaultDevice() != nil, "This machine has no GPU"))
struct ShaderTextTests {
    static let root = URL(filePath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent()

    static let files = [
        "BoothKit/Sources/BoothRender/Live/Live.metal", "ShaderLab/Drafts/Grade/Grade.metal",
        "ShaderLab/Drafts/Grain/Grain.metal", "ShaderLab/Drafts/Vignette/Vignette.metal",
    ]

    @Test(arguments: files)
    func compiles(file: String) throws {
        let device = try #require(MTLCreateSystemDefaultDevice())
        let text = try String(contentsOf: Self.root.appending(path: file), encoding: .utf8)
        let whole = ShaderCompiler.whole(text, file: file, shared: try ShaderCompiler.sharedText())
        let library = try device.makeLibrary(source: whole, options: ShaderCompiler.options)
        #expect(!library.functionNames.isEmpty)
    }
}

struct LiveSizeTests {
    private let wide = LivePath.Size(shape: 16.0 / 9)

    @Test func theMirrorHasTheShapeOfThePhoto() {
        #expect(wide.width == 2560 && wide.height == 1440)
        let photo = LivePath.Size(shape: 1.5)
        #expect(photo.width == 2160 && photo.height == 1440)
        let tall = LivePath.Size(shape: 0.75, width: 4032, height: 3024)
        #expect(tall.width == 2268 && tall.height == 3024)
        let flat = LivePath.Size(shape: 3, width: 4032, height: 3024)
        #expect(flat.width == 4032 && flat.height == 1344)
    }

    @Test func aSquareCameraLosesTopAndBottom() {
        let crop = LivePath.crop(width: 1552, height: 1552, to: wide)
        #expect(crop.x == 1)
        #expect(abs(crop.y - 0.5625) < 0.0001)
    }

    @Test func aWideSceneLosesItsSides() {
        let crop = LivePath.crop(width: 4000, height: 1000, to: wide)
        #expect(abs(crop.x - 0.4444) < 0.001)
        #expect(crop.y == 1)
    }
}

/// Skipped, and printed as skipped, only on a machine without a Metal 4 GPU.
@Suite(.serialized, .enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct LivePathTests {
    /// Linear Display P3 values of one pixel.
    private func pixel(_ picture: Picture, _ x: Double, _ y: Double = 0.5) -> SIMD4<Float> {
        var value = SIMD4<Float16>()
        let place = MTLRegionMake2D(
            Int(x * Double(picture.width)), Int(y * Double(picture.height)), 1, 1)
        picture.texture.getBytes(&value, bytesPerRow: 8, from: place, mipmapLevel: 0)
        return SIMD4<Float>(value)
    }

    private func buffer(_ width: Int, _ height: Int, _ format: OSType) throws -> CVPixelBuffer {
        var created: CVPixelBuffer?
        let options =
            [
                kCVPixelBufferIOSurfacePropertiesKey: [String: Any](),
                kCVPixelBufferMetalCompatibilityKey: true,
            ] as CFDictionary
        CVPixelBufferCreate(nil, width, height, format, options, &created)
        return try #require(created)
    }

    /// A camera picture of one color, red by default, and a mask that is white on the left half.
    private func input(luma y: Int32 = 63, chroma: (UInt8, UInt8) = (102, 240)) throws -> LivePath.Input {
        let picture = try buffer(1280, 720, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange)
        CVPixelBufferLockBaseAddress(picture, [])
        let luma = try #require(CVPixelBufferGetBaseAddressOfPlane(picture, 0))
        memset(luma, y, CVPixelBufferGetBytesPerRowOfPlane(picture, 0) * 720)
        let colors = try #require(CVPixelBufferGetBaseAddressOfPlane(picture, 1))
            .assumingMemoryBound(to: UInt8.self)
        for index in 0..<CVPixelBufferGetBytesPerRowOfPlane(picture, 1) * 360 {
            colors[index] = index % 2 == 0 ? chroma.0 : chroma.1
        }
        CVPixelBufferUnlockBaseAddress(picture, [])

        let mask = try buffer(256, 144, kCVPixelFormatType_OneComponent8)
        CVPixelBufferLockBaseAddress(mask, [])
        let base = try #require(CVPixelBufferGetBaseAddress(mask))
        for y in 0..<144 {
            memset(base + y * CVPixelBufferGetBytesPerRow(mask), 0, 256)
            memset(base + y * CVPixelBufferGetBytesPerRow(mask), 255, 128)
        }
        CVPixelBufferUnlockBaseAddress(mask, [])
        return LivePath.Input(picture: picture, mask: mask)
    }

    private let displayP3 = CGColorSpace(name: CGColorSpace.displayP3)!

    private func greenScene() -> CGImage { flatScene([0, 1, 0, 1]) }

    private func flatScene(_ color: [CGFloat]) -> CGImage {
        let context = CGContext(
            data: nil, width: 1600, height: 900, bitsPerComponent: 8, bytesPerRow: 0,
            space: displayP3, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        context.setFillColor(CGColor(colorSpace: displayP3, components: color)!)
        context.fill(CGRect(x: 0, y: 0, width: 1600, height: 900))
        return context.makeImage()!
    }

    private var plain: LiveLook {
        var look = LiveLook()
        (look.match, look.rim, look.shadow) = (0, 0, 0)
        return look
    }

    private func isRed(_ color: SIMD4<Float>) -> Bool { color.x > 0.6 && color.y < 0.15 }
    private func isGreen(_ color: SIMD4<Float>) -> Bool { color.y > 0.9 && color.x < 0.1 }

    @Test func thePersonStandsInFrontOfTheScene() async throws {
        let path = try LivePath(scene: greenScene())
        let report = try await path.draw(input(), look: plain)
        #expect(report.stages.count == LiveStage.allCases.count)
        #expect(report.total > 0)
        let picture = try await path.picture()
        #expect(isRed(pixel(picture, 0.25)))
        #expect(isGreen(pixel(picture, 0.75)))
    }

    /// The same people and the same scene, only the number of pixels and the shape differ.
    @Test func aPhotoLooksLikeTheMirror() async throws {
        let path = try LivePath(
            scene: greenScene(), size: LivePath.Size(shape: 1, width: 4032, height: 3024),
            isForScreen: false)
        var look = plain
        look.shadow = 1
        _ = try await path.draw(input(), look: look)
        let photo = try await path.picture()
        #expect(photo.width == 3024 && photo.height == 3024)
        #expect(isRed(pixel(photo, 0.2)))
        #expect(isGreen(pixel(photo, 0.95)))

        let mirror = try LivePath(scene: greenScene(), size: LivePath.Size(shape: 1))
        _ = try await mirror.draw(input(), look: look)
        let picture = try await mirror.picture()
        for x in [0.505, 0.52, 0.54] {
            #expect(abs(pixel(photo, x).y - pixel(picture, x).y) < 0.05)
        }
    }

    /// Blue: solid in the middle fifth of the picture, half see-through right of it, empty elsewhere.
    private func blueArm(width: Int = 1600, height: Int = 900) -> CGImage {
        let context = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: displayP3, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        for (from, alpha) in [(0.4, 1.0), (0.6, 0.5)] {
            context.setFillColor(CGColor(colorSpace: displayP3, components: [0, 0, 1, alpha])!)
            context.fill(
                CGRect(x: from * Double(width), y: 0, width: 0.2 * Double(width), height: Double(height)))
        }
        return context.makeImage()!
    }

    @Test(arguments: [true, false])
    func whatStandsInFrontCoversThePeople(isMirror: Bool) async throws {
        let size =
            isMirror
            ? LivePath.Size(shape: 16.0 / 9)
            : LivePath.Size(shape: 16.0 / 9, width: 4032, height: 3024)
        let path = try LivePath(
            scene: greenScene(), front: blueArm(), size: size, isForScreen: isMirror)
        _ = try await path.draw(input(), look: plain)
        let picture = try await path.picture()
        #expect(isRed(pixel(picture, 0.25)))
        // Over the person and over the scene.
        for x in [0.45, 0.55] {
            let color = pixel(picture, x)
            #expect(color.z > 0.95 && color.x < 0.05 && color.y < 0.05, "\(color)")
        }
        let half = pixel(picture, 0.7)
        #expect(abs(half.y - 0.5) < 0.03 && abs(half.z - 0.5) < 0.03, "\(half)")
        #expect(isGreen(pixel(picture, 0.9)))

        // Gone with the next scene.
        try await path.setScene(greenScene())
        _ = try await path.draw(input(), look: plain)
        #expect(isRed(pixel(try await path.picture(), 0.45)))
    }

    /// A character's arm once lay over a customer's nose and mouth.
    @Test func nothingInFrontCoversAFace() async throws {
        let path = try LivePath(scene: greenScene(), front: blueArm())
        #expect(await path.wantsFaces(plain))
        func isBlue(_ color: SIMD4<Float>) -> Bool { color.z > 0.95 && color.x < 0.05 }

        // Without a face there is nothing to spare.
        _ = try await path.draw(input(), look: plain)
        #expect(isBlue(pixel(try await path.picture(), 0.43, 0.35)))

        var withFace = try input()
        withFace.faces = [LiveFace(box: CGRect(x: 0.38, y: 0.2, width: 0.1, height: 0.3))]
        _ = try await path.draw(withFace, look: plain)
        let picture = try await path.picture()
        // From the forehead to the mouth.
        for y in [0.15, 0.25, 0.35, 0.45] { #expect(isRed(pixel(picture, 0.43, y)), "\(y)") }
        // The throat below, and the scene next to the head.
        #expect(isBlue(pixel(picture, 0.43, 0.6)))
        #expect(isBlue(pixel(picture, 0.55, 0.35)))

        // Across the edge of the head the arm follows the person, with no scene shining through.
        withFace.faces = [LiveFace(box: CGRect(x: 0.45, y: 0.2, width: 0.1, height: 0.3))]
        _ = try await path.draw(withFace, look: plain)
        let edge = try await path.picture()
        for x in stride(from: 0.47, through: 0.53, by: 1.0 / 1280) {
            #expect(pixel(edge, x, 0.35).y < 0.15, "\(x)")
        }

        try await path.setScene(greenScene())
        #expect(await !path.wantsFaces(plain))
    }

    private func clearScene(_ alpha: CGFloat) -> CGImage {
        let context = CGContext(
            data: nil, width: 1600, height: 900, bitsPerComponent: 8, bytesPerRow: 0,
            space: displayP3, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        context.setFillColor(CGColor(colorSpace: displayP3, components: [0, 1, 0, alpha])!)
        context.fill(CGRect(x: 0, y: 0, width: 1600, height: 900))
        return context.makeImage()!
    }

    /// With every light setting on, and right at the edge of the person too.
    @Test func aClearSceneIsTheCameraPicture() async throws {
        let path = try LivePath(scene: clearScene(0))
        var look = LiveLook()
        (look.match, look.rim, look.shadow) = (1, 1, 1)
        _ = try await path.draw(input(), look: look)
        let picture = try await path.picture()
        // The camera picture is the same red everywhere.
        let red = pixel(picture, 0.02)
        #expect(isRed(red))
        for x in stride(from: 0.02, to: 1, by: 0.005) {
            let apart = pixel(picture, x) - red
            #expect(max(apart.max(), -apart.min()) < 0.002, "\(x): \(apart)")
        }
    }

    @Test func aHalfClearSceneMixesWithTheRoom() async throws {
        let path = try LivePath(scene: clearScene(0.5))
        _ = try await path.draw(input(), look: plain)
        let picture = try await path.picture()
        let (person, back) = (pixel(picture, 0.25), pixel(picture, 0.75))
        #expect(isRed(person))
        #expect(abs(back.y - 0.5 - person.y / 2) < 0.02 && abs(back.x - person.x / 2) < 0.02, "\(back)")
    }

    @Test func somethingInFrontNeedsTheShapeOfTheScene() async throws {
        #expect(throws: RenderError.self) {
            try LivePath(scene: greenScene(), front: blueArm(width: 900, height: 900))
        }
        let path = try LivePath(scene: greenScene())
        await #expect(throws: RenderError.self) {
            try await path.setScene(flatScene([1, 1, 1, 1]), front: blueArm(width: 900, height: 900))
        }
        // The old scene stays.
        _ = try await path.draw(input(), look: plain)
        #expect(isGreen(pixel(try await path.picture(), 0.75)))
    }

    @Test func theShadowDarkensOnlyTheSceneNearThePerson() async throws {
        let path = try LivePath(scene: greenScene())
        var look = plain
        look.shadow = 1
        _ = try await path.draw(input(), look: look)
        let picture = try await path.picture()
        #expect(pixel(picture, 0.505).y < 0.7)
        #expect(isGreen(pixel(picture, 0.95)))
        #expect(isRed(pixel(picture, 0.25)))
    }

    /// The blue of a clear sky once turned light skin purple.
    @Test func facesStaySkinColoredUnderABlueSky() async throws {
        let path = try LivePath(scene: flatScene([0.28, 0.40, 0.62, 1]))
        var look = plain
        look.match = LiveLook().match
        _ = try await path.draw(input(luma: 186, chroma: (107, 150)), look: look)
        let face = pixel(try await path.picture(), 0.25)
        #expect(face.x > face.y * 1.2)
        #expect(face.y > face.z * 1.2)
    }

    @Test func effectsRunInTheLivePictureToo() async throws {
        let path = try LivePath(scene: greenScene())
        let drafts = ShaderTextTests.root.appending(path: "ShaderLab/Drafts")
        let grade = EffectFiles(folder: drafts.appending(path: "Grade"))
        // No color at all: red and green turn gray.
        try await path.setEffects([(grade, [0, 1, 0, 0])])
        _ = try await path.draw(input(), look: plain)
        let color = pixel(try await path.picture(), 0.75)
        #expect(abs(color.x - color.y) < 0.02 && abs(color.y - color.z) < 0.02)
    }

    @Test func aSceneChangedWhileDrawingStillLightsTheEdge() async throws {
        let path = try LivePath(scene: greenScene())
        let input = try input()
        async let drawing = path.draw(input, look: plain)
        try await path.setScene(greenScene())
        _ = try await drawing
        var look = plain
        look.rim = 1
        _ = try await path.draw(input, look: plain)
        let before = pixel(try await path.picture(), 0.495)
        _ = try await path.draw(input, look: look)
        // The light comes from the small copies of the new scene.
        #expect(pixel(try await path.picture(), 0.495).y - before.y > 0.03)
    }

    /// A shoulder next to a white cow once ended in fog.
    @Test func aWhiteSceneDoesNotWashOutTheEdge() async throws {
        let path = try LivePath(scene: flatScene([1, 1, 1, 1]))
        var look = plain
        _ = try await path.draw(input(), look: look)
        let before = pixel(try await path.picture(), 0.495)
        look.rim = 1
        _ = try await path.draw(input(), look: look)
        let light = pixel(try await path.picture(), 0.495) - before
        #expect(light.y > 0.02 && light.y < 0.15, "\(light)")
    }

    @Test func aHundredPicturesInARow() async throws {
        let path = try LivePath(scene: greenScene())
        let input = try input()
        for index in 0..<100 {
            _ = try await path.draw(input, look: LiveLook(), time: Double(index) / 30)
        }
        // In the true direction, so the person is on the left, as in the camera picture.
        let picture = try await path.picture()
        #expect(isRed(pixel(picture, 0.05)))
        #expect(isGreen(pixel(picture, 0.95)))
    }
}
