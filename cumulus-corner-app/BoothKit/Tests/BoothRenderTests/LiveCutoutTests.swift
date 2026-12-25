import CoreVideo
import Foundation
import Metal
import Testing
@testable import BoothRender

/// The edge of the people, on a drawn picture where every pixel is known. It runs with the older
/// command queue, so it works on any Mac that has a GPU, also GitHub's.
@Suite(.enabled(if: MTLCreateSystemDefaultDevice() != nil, "This machine has no GPU"))
struct LiveCutoutTests {
    /// The drawn camera picture.
    private static let (width, height) = (1280, 720)
    /// The same shape as Vision's middle level.
    private static let (maskWidth, maskHeight) = (512, 288)
    /// As the eye sees them, in the camera's color space.
    private static let person = SIMD3<Float>(0.25, 0.16, 0.12)
    private static let room = SIMD3<Float>(0.92, 0.85, 0.60)

    /// Somebody on the left who holds many fingers into the picture, as wide as the gaps between them.
    private static func isPerson(_ x: Int, _ y: Int) -> Bool { x < 500 || (x < 620 && y % 28 < 14) }

    /// Vision's mask is like this: right on the whole, but every edge is spread over a wide strip.
    private static let mask: [UInt8] = {
        var sums = [Int32](repeating: 0, count: (width + 1) * (height + 1))
        for y in 0..<height {
            var row: Int32 = 0
            for x in 0..<width {
                row += isPerson(x, y) ? 1 : 0
                sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1] + row
            }
        }
        return (0..<maskWidth * maskHeight).map { index in
            let (column, row) = (index % maskWidth, index / maskWidth)
            let left = max(0, (column - 3) * 5 / 2), right = min(width, (column + 4) * 5 / 2)
            let top = max(0, (row - 3) * 5 / 2), bottom = min(height, (row + 4) * 5 / 2)
            let inside =
                sums[bottom * (width + 1) + right] - sums[top * (width + 1) + right]
                - sums[bottom * (width + 1) + left] + sums[top * (width + 1) + left]
            return UInt8(Int(inside) * 255 / ((right - left) * (bottom - top)))
        }
    }()

    private func brightness(_ color: SIMD3<Float>) -> Float {
        0.2126 * color.x + 0.7152 * color.y + 0.0722 * color.z
    }

    private func texture(
        _ format: MTLPixelFormat, _ width: Int, _ height: Int, _ bytes: [UInt8]? = nil,
        on device: any MTLDevice
    ) throws -> any MTLTexture {
        let description = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: format, width: width, height: height, mipmapped: false)
        description.usage = [.shaderRead, .shaderWrite]
        description.storageMode = .shared
        let texture = try #require(device.makeTexture(descriptor: description))
        if let bytes {
            texture.replace(
                region: MTLRegionMake2D(0, 0, width, height), mipmapLevel: 0, withBytes: bytes,
                bytesPerRow: bytes.count / height)
        }
        return texture
    }

    /// People without a room behind them: color times part, and part.
    private func cutOut(_ look: LiveLook) throws -> [SIMD4<Float16>] {
        let device = try #require(MTLCreateSystemDefaultDevice())
        let file = "BoothKit/Sources/BoothRender/Live/Live.metal"
        let text = try String(contentsOf: ShaderTextTests.root.appending(path: file), encoding: .utf8)
        let library = try device.makeLibrary(
            source: ShaderCompiler.whole(text, file: file, shared: ShaderCompiler.sharedText()),
            options: ShaderCompiler.options)
        let people = try texture(.rgba16Float, LivePath.width, LivePath.height, on: device)
        let cutout = try LiveCutout(into: people, device: device) {
            try device.makeComputePipelineState(function: #require(library.makeFunction(name: $0)))
        }

        let colors = [Self.room, Self.person]
        let luma = colors.map { UInt8((16 + 219 * brightness($0)).rounded()) }
        let blue = colors.map { UInt8((128 + 224 * ($0.z - brightness($0)) / 1.8556).rounded()) }
        let red = colors.map { UInt8((128 + 224 * ($0.x - brightness($0)) / 1.5748).rounded()) }
        var (lumas, chromas) = ([UInt8](), [UInt8]())
        for y in 0..<Self.height {
            for x in 0..<Self.width {
                let index = Self.isPerson(x, y) ? 1 : 0
                lumas.append(luma[index])
                if x % 2 == 0 && y % 2 == 0 { chromas += [blue[index], red[index]] }
            }
        }
        var picture: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, Self.width, Self.height, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, nil, &picture)
        var numbers = LivePath.Numbers(look, for: try #require(picture), scene: [1, 1])

        let commands = try #require(device.makeCommandQueue()?.makeCommandBuffer())
        let encoder = try #require(commands.makeComputeCommandEncoder())
        let steps = cutout.steps(
            luma: try texture(.r8Unorm, Self.width, Self.height, lumas, on: device),
            chroma: try texture(.rg8Unorm, Self.width / 2, Self.height / 2, chromas, on: device),
            mask: try texture(.r8Unorm, Self.maskWidth, Self.maskHeight, Self.mask, on: device))
        for step in steps {
            #expect(step.textures.count <= LiveCutout.mostTextures)
            let result = try #require(step.textures.last)
            encoder.setComputePipelineState(step.pipeline)
            encoder.setTextures(step.textures, range: 0..<step.textures.count)
            encoder.setBytes(&numbers, length: MemoryLayout<LivePath.Numbers>.stride, index: 0)
            encoder.dispatchThreads(
                MTLSize(width: result.width, height: result.height, depth: 1),
                threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
        }
        encoder.endEncoding()
        commands.commit()
        commands.waitUntilCompleted()
        #expect(commands.error == nil)

        var pixels = [SIMD4<Float16>](repeating: .zero, count: people.width * people.height)
        people.getBytes(
            &pixels, bytesPerRow: people.width * 8,
            from: MTLRegionMake2D(0, 0, people.width, people.height), mipmapLevel: 0)
        return pixels
    }

    private var straight: LiveLook {
        var look = LiveLook()
        look.mirrored = false
        return look
    }

    /// The mask alone, made a little harder: how the edge was before.
    private func maskAlone(_ x: Int, _ y: Int) -> Float {
        let column = min(Self.maskWidth - 1, x * Self.maskWidth / LivePath.width)
        let row = min(Self.maskHeight - 1, y * Self.maskHeight / LivePath.height)
        let part = min(1, max(0, (Float(Self.mask[row * Self.maskWidth + column]) / 255 - 0.25) * 2))
        return part * part * (3 - 2 * part)
    }

    @Test func fingersStayApart() throws {
        let people = try cutOut(straight)
        var (now, before, count): (Float, Float, Float) = (0, 0, 0)
        for y in 200..<1240 {
            for x in 900..<1340 {
                let truth: Float = Self.isPerson(x / 2, y / 2) ? 1 : 0
                now += abs(Float(people[y * LivePath.width + x].w) - truth)
                before += abs(maskAlone(x, y) - truth)
                count += 1
            }
        }
        print("edge: off by \(now / count) of a person, with the mask alone \(before / count)")
        #expect(now < before / 2)
    }

    /// A strip of the bright room around dark hair was what customers saw first.
    @Test func theRoomDoesNotStickToTheEdge() throws {
        let people = try cutOut(straight)
        let light = SIMD3<Float>(
            pow(Self.person.x, 2.2), pow(Self.person.y, 2.2), pow(Self.person.z, 2.2))
        let truth = 0.2126 * light.x + 0.7152 * light.y + 0.0722 * light.z
        var (off, count): (Float, Float) = (0, 0)
        for y in 200..<1240 {
            for x in 900..<1340 {
                let pixel = SIMD4<Float>(people[y * LivePath.width + x])
                guard pixel.w > 0.3 else { continue }
                off += abs((0.2290 * pixel.x + 0.6917 * pixel.y + 0.0793 * pixel.z) / pixel.w - truth)
                count += 1
            }
        }
        print("edge: people are \(off / count) too bright or too dark, the room is about 0.68")
        #expect(count > 1000)
        #expect(off / count < 0.03)
    }

    @Test func farFromTheEdgeNothingChanges() throws {
        let people = try cutOut(straight)
        #expect(people[700 * LivePath.width + 300].w > 0.99)
        #expect(people[700 * LivePath.width + 2000].w < 0.01)
        var mirrored = straight
        mirrored.mirrored = true
        let turned = try cutOut(mirrored)
        #expect(turned[700 * LivePath.width + 300].w < 0.01)
        #expect(turned[700 * LivePath.width + 2200].w > 0.99)
    }
}
