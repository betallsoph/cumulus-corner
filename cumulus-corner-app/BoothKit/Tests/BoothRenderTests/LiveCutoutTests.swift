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
    private static let mirror = LivePath.Size(shape: 16.0 / 9)
    /// What a 12 megapixel photo of the same shape is put together at.
    private static let photo = LivePath.Size(shape: 16.0 / 9, width: 4032, height: 3024)
    /// The same shape as Vision's middle level.
    private static let (maskWidth, maskHeight) = (512, 288)
    /// As the eye sees them, in the camera's color space.
    private static let person = SIMD3<Float>(0.25, 0.16, 0.12)
    private static let room = SIMD3<Float>(0.92, 0.85, 0.60)

    /// Somebody on the left, and the mask Vision could give for them.
    private struct Drawing: Sendable {
        let isPerson: @Sendable (_ x: Int, _ y: Int) -> Bool
        let mask: [UInt8]

        init(
            isPerson: @escaping @Sendable (Int, Int) -> Bool,
            seen: @Sendable (Int, Int) -> Bool
        ) {
            self.isPerson = isPerson
            mask = LiveCutoutTests.mask(of: seen)
        }
    }

    /// Many fingers held into the picture, as wide as the gaps between them.
    private static let fingers = Drawing(isPerson: isFinger, seen: isFinger)
    @Sendable private static func isFinger(_ x: Int, _ y: Int) -> Bool {
        x < 500 || (x < 620 && y % 28 < 14)
    }

    /// Thin strands of hair the mask knows nothing about.
    private static let hair = Drawing(
        isPerson: { x, y in x < 500 || (x < 540 && y % 28 < 4) }, seen: { x, _ in x < 500 })

    /// Vision's mask is like this: right on the whole, but every edge is spread over a wide strip.
    private static func mask(of isPerson: (Int, Int) -> Bool) -> [UInt8] {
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
    }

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
    private struct People {
        let size: LivePath.Size
        let pixels: [SIMD4<Float16>]

        /// Places are counted in the mirror's pixels, whatever size this is.
        subscript(x: Int, y: Int) -> SIMD4<Float> {
            let column = (2 * x + 1) * size.width / (2 * LiveCutoutTests.mirror.width)
            let row = (2 * y + 1) * size.height / (2 * LiveCutoutTests.mirror.height)
            return SIMD4<Float>(pixels[row * size.width + column])
        }
    }

    private func cutOut(_ drawing: Drawing, _ size: LivePath.Size) throws -> People {
        let device = try #require(MTLCreateSystemDefaultDevice())
        let file = "BoothKit/Sources/BoothRender/Live/Live.metal"
        let text = try String(contentsOf: ShaderTextTests.root.appending(path: file), encoding: .utf8)
        let library = try device.makeLibrary(
            source: ShaderCompiler.whole(text, file: file, shared: ShaderCompiler.sharedText()),
            options: ShaderCompiler.options)
        let people = try texture(.rgba16Float, size.width, size.height, on: device)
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
                let index = drawing.isPerson(x, y) ? 1 : 0
                lumas.append(luma[index])
                if x % 2 == 0 && y % 2 == 0 { chromas += [blue[index], red[index]] }
            }
        }
        var picture: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, Self.width, Self.height, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, nil, &picture)
        var numbers = LivePath.Numbers(
            LiveLook(), for: try #require(picture), size: size, scene: [1, 1])

        let commands = try #require(device.makeCommandQueue()?.makeCommandBuffer())
        let encoder = try #require(commands.makeComputeCommandEncoder())
        let steps = cutout.steps(
            luma: try texture(.r8Unorm, Self.width, Self.height, lumas, on: device),
            chroma: try texture(.rg8Unorm, Self.width / 2, Self.height / 2, chromas, on: device),
            mask: try texture(.r8Unorm, Self.maskWidth, Self.maskHeight, drawing.mask, on: device))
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
        return People(size: size, pixels: pixels)
    }

    /// The mask alone, made a little harder: how the edge was before.
    private func maskAlone(_ x: Int, _ y: Int) -> Float {
        let column = min(Self.maskWidth - 1, x * Self.maskWidth / Self.mirror.width)
        let row = min(Self.maskHeight - 1, y * Self.maskHeight / Self.mirror.height)
        let part = min(1, max(0, (Float(Self.fingers.mask[row * Self.maskWidth + column]) / 255 - 0.25) * 2))
        return part * part * (3 - 2 * part)
    }

    @Test(arguments: [mirror, photo])
    func fingersStayApart(size: LivePath.Size) throws {
        let people = try cutOut(Self.fingers, size)
        var (now, before, count): (Float, Float, Float) = (0, 0, 0)
        for y in 200..<1240 {
            for x in 900..<1340 {
                let truth: Float = Self.isFinger(x / 2, y / 2) ? 1 : 0
                now += abs(people[x, y].w - truth)
                before += abs(maskAlone(x, y) - truth)
                count += 1
            }
        }
        print("edge: off by \(now / count) of a person, with the mask alone \(before / count)")
        #expect(now < before / 2)
    }

    /// A strip of the bright room around dark hair was what customers saw first.
    @Test(arguments: [mirror, photo])
    func theRoomDoesNotStickToTheEdge(size: LivePath.Size) throws {
        let people = try cutOut(Self.fingers, size)
        let light = SIMD3<Float>(
            pow(Self.person.x, 2.2), pow(Self.person.y, 2.2), pow(Self.person.z, 2.2))
        let truth = 0.2126 * light.x + 0.7152 * light.y + 0.0722 * light.z
        var (off, count): (Float, Float) = (0, 0)
        for y in 200..<1240 {
            for x in 900..<1340 {
                let pixel = people[x, y]
                guard pixel.w > 0.3 else { continue }
                off += abs((0.2290 * pixel.x + 0.6917 * pixel.y + 0.0793 * pixel.z) / pixel.w - truth)
                count += 1
            }
        }
        print("edge: people are \(off / count) too bright or too dark, the room is about 0.68")
        #expect(count > 1000)
        #expect(off / count < 0.03)
    }

    @Test(arguments: [mirror, photo])
    func farFromTheEdgeNothingChanges(size: LivePath.Size) throws {
        let people = try cutOut(Self.fingers, size)
        #expect(people[300, 700].w > 0.99)
        #expect(people[2000, 700].w < 0.01)
    }

    /// Customers choose with the mirror, so the print must not lose hair they saw there.
    @Test func aPhotoKeepsAsMuchHairAsTheMirror() throws {
        /// How much of the strands is left near the head, inside them and not at their edges.
        func kept(_ size: LivePath.Size) throws -> Float {
            let people = try cutOut(Self.hair, size)
            var (sum, count): (Float, Float) = (0, 0)
            for y in 200..<1240 where (2..<6).contains(y % 56) {
                for x in 1000..<1032 {
                    sum += people[x, y].w
                    count += 1
                }
            }
            return sum / count
        }
        let (mirror, photo) = (try kept(Self.mirror), try kept(Self.photo))
        print("edge: the mirror keeps \(mirror) of the hair near the head, a photo \(photo)")
        #expect(mirror > 0.4)
        #expect(abs(mirror - photo) < 0.05)
    }
}
