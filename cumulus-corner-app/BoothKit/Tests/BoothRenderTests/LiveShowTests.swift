import CoreVideo
import Foundation
import Metal
import Testing
@testable import BoothRender

/// The last step, on any Mac that has a GPU, also GitHub's: customers see themselves like in a
/// mirror, while photos keep the true direction.
@Suite(.enabled(if: MTLCreateSystemDefaultDevice() != nil, "This machine has no GPU"))
struct LiveShowTests {
    private func texture(_ device: any MTLDevice, _ width: Int, _ height: Int) throws -> any MTLTexture {
        let description = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: .rgba16Float, width: width, height: height, mipmapped: false)
        description.usage = [.shaderRead, .shaderWrite]
        description.storageMode = .shared
        return try #require(device.makeTexture(descriptor: description))
    }

    /// The left and the right end of the window, for a picture that is bright on its left half.
    private func ends(mirrored: Bool) throws -> (left: Float16, right: Float16) {
        let device = try #require(MTLCreateSystemDefaultDevice())
        let file = "BoothKit/Sources/BoothRender/Live/Live.metal"
        let text = try String(contentsOf: ShaderTextTests.root.appending(path: file), encoding: .utf8)
        let library = try device.makeLibrary(
            source: ShaderCompiler.whole(text, file: file, shared: ShaderCompiler.sharedText()),
            options: ShaderCompiler.options)
        let show = try device.makeComputePipelineState(
            function: #require(library.makeFunction(name: "show")))

        let picture = try texture(device, 256, 128)
        let row = (0..<256).map { SIMD4<Float16>(repeating: $0 < 128 ? 1 : 0) }
        picture.replace(
            region: MTLRegionMake2D(0, 0, 256, 128), mipmapLevel: 0,
            withBytes: (0..<128).flatMap { _ in row }, bytesPerRow: 256 * 8)
        let window = try texture(device, 64, 32)
        var look = LiveLook()
        look.mirrored = mirrored
        var camera: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, 256, 128, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, nil, &camera)
        var numbers = LivePath.Numbers(
            look, for: try #require(camera), size: LivePath.Size(shape: 2), scene: [1, 1])

        let commands = try #require(device.makeCommandQueue()?.makeCommandBuffer())
        let encoder = try #require(commands.makeComputeCommandEncoder())
        encoder.setComputePipelineState(show)
        encoder.setTextures([picture, window], range: 0..<2)
        encoder.setBytes(&numbers, length: MemoryLayout<LivePath.Numbers>.stride, index: 0)
        encoder.dispatchThreads(
            MTLSize(width: 64, height: 32, depth: 1),
            threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
        encoder.endEncoding()
        commands.commit()
        commands.waitUntilCompleted()
        #expect(commands.error == nil)

        func brightness(_ x: Int) -> Float16 {
            var pixel = SIMD4<Float16>()
            window.getBytes(
                &pixel, bytesPerRow: 8, from: MTLRegionMake2D(x, 16, 1, 1), mipmapLevel: 0)
            return pixel.x
        }
        return (brightness(4), brightness(60))
    }

    @Test func theMirrorSwapsLeftAndRight() throws {
        let mirror = try ends(mirrored: true)
        #expect(mirror.left == 0 && mirror.right == 1)
        let straight = try ends(mirrored: false)
        #expect(straight.left == 1 && straight.right == 0)
    }
}
