import BoothRender
import CoreGraphics
import Foundation
import Testing

/// Skipped, and printed as skipped, only on a machine without a Metal 4 GPU.
@Suite(.enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct RenderTests {
    static let start = """
        struct Sliders { float light; };
        kernel void effect(texture2d<float> source [[texture(0)]],
                           texture2d<float, access::write> result [[texture(1)]],
                           constant Common &common [[buffer(0)]],
                           constant Sliders &sliders [[buffer(1)]],
                           uint2 pixel [[thread_position_in_grid]]) {

        """
    let info: EffectInfo
    let engine: Engine

    init() throws {
        info = try EffectInfo(json: EffectInfoTests.json())
        engine = try Engine()
    }

    /// One flat color, 8 bits per channel sRGB.
    private func flat(_ color: [CGFloat], width: Int = 40, height: Int = 30) -> CGImage {
        let space = CGColorSpace(name: CGColorSpace.sRGB)!
        let context = CGContext(
            data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
            space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        context.setFillColor(CGColor(colorSpace: space, components: color + [1])!)
        context.fill(CGRect(x: 0, y: 0, width: width, height: height))
        return context.makeImage()!
    }

    /// The middle pixel, back in 8-bit sRGB.
    private func middle(_ image: CGImage) -> [Int] {
        var bytes = [UInt8](repeating: 0, count: image.width * image.height * 4)
        let context = CGContext(
            data: &bytes, width: image.width, height: image.height, bitsPerComponent: 8,
            bytesPerRow: image.width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        let index = (image.height / 2 * image.width + image.width / 2) * 4
        return bytes[index..<index + 3].map(Int.init)
    }

    @Test func colorsComeBackTheSameAndSlidersReachTheShader() throws {
        let effect = try engine.compile(
            Self.start + "result.write(float4(source.read(pixel).rgb * sliders.light, 1), pixel); }",
            file: "Light.metal", info: info)
        let source = try engine.picture(flat([0.8, 0.4, 0.2]))
        let same = try engine.run(effect, on: source, values: [1])
        for (got, expected) in zip(middle(try same.picture.image()), [204, 102, 51]) {
            #expect(abs(got - expected) <= 1)
        }
        #expect(same.gpuMilliseconds > 0)
        let black = try engine.run(effect, on: source, values: [0])
        #expect(middle(try black.picture.image()) == [0, 0, 0])
    }

    @Test func aMistakeReportsTheLineInItsOwnFile() {
        // `start` ends after line 6, so the mistake is on line 7.
        #expect {
            try engine.compile(Self.start + "nonsense = 1; }", file: "Broken.metal", info: info)
        } throws: { error in
            guard case RenderError.shader(let problems) = error else { return false }
            return problems.first?.line == 7 && problems.first?.text.contains("nonsense") == true
        }
    }

    @Test func aDifferentNumberOfSlidersIsAnError() throws {
        let two = Self.start.replacing("float light;", with: "float light; float other;")
        #expect(throws: RenderError.sliderCount(shader: 2, info: 1)) {
            try engine.compile(
                two + "result.write(float4(sliders.light + sliders.other), pixel); }",
                file: "Two.metal", info: info)
        }
    }

    @Test func aFileWithoutTheEffectFunctionIsAnError() {
        #expect(throws: RenderError.noKernel) {
            try engine.compile("// nothing yet", file: "Empty.metal", info: info)
        }
    }

    @Test func scaleFollowsThePictureHeight() throws {
        let effect = try engine.compile(
            Self.start + "result.write(float4(float3(common.scale * sliders.light), 1), pixel); }",
            file: "Scale.metal", info: info)
        // 500 pixels high is half a pixel per thousandth: linear 0.5 is 188 in sRGB.
        let source = try engine.picture(flat([0, 0, 0], width: 100, height: 500))
        let result = middle(try engine.run(effect, on: source, values: [1]).picture.image())
        #expect(abs(result[0] - 188) <= 1)
    }
}
