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
    @Test func aSquareCameraLosesTopAndBottom() {
        let crop = LivePath.crop(width: 1552, height: 1552)
        #expect(crop.x == 1)
        #expect(abs(crop.y - 0.5625) < 0.0001)
    }

    @Test func aWideSceneLosesItsSides() {
        let crop = LivePath.crop(width: 4000, height: 1000)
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
        (look.match, look.rim, look.shadow, look.mirrored) = (0, 0, 0, false)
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

    @Test func theMirrorSwapsLeftAndRight() async throws {
        let path = try LivePath(scene: greenScene())
        var look = plain
        look.mirrored = true
        _ = try await path.draw(input(), look: look)
        let picture = try await path.picture()
        #expect(isGreen(pixel(picture, 0.25)))
        #expect(isRed(pixel(picture, 0.75)))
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
        _ = try await path.draw(input, look: look)
        // The light comes from the small copies of the new scene.
        #expect(pixel(try await path.picture(), 0.497).y > 0.3)
    }

    @Test func aHundredPicturesInARow() async throws {
        let path = try LivePath(scene: greenScene())
        let input = try input()
        for index in 0..<100 {
            _ = try await path.draw(input, look: LiveLook(), time: Double(index) / 30)
        }
        #expect(isGreen(pixel(try await path.picture(), 0.05)))
    }
}
