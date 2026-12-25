import CoreGraphics
import CoreVideo
import Foundation
import Metal
import MetalFX
import QuartzCore

/// The live picture: a camera picture and its mask go in, the finished picture comes out, every
/// step on the GPU in one go.
public actor LivePath {
    /// Both buffers are only read.
    public struct Input: @unchecked Sendable {
        /// Video range YCbCr with two planes, the camera's own format.
        public var picture: CVPixelBuffer
        /// One byte per pixel, any size, white where there is a person.
        public var mask: CVPixelBuffer

        public init(picture: CVPixelBuffer, mask: CVPixelBuffer) {
            self.picture = picture
            self.mask = mask
        }
    }

    /// The same layout as `Live` in Live.metal.
    struct Numbers {
        var size: SIMD2<Float>
        var crop: SIMD2<Float>
        var sceneCrop: SIMD2<Float>
        var weights: SIMD2<Float>
        var range: SIMD4<Float>
        var edge: Float
        var grow: Float
        var match: Float
        var rim: Float
        var shadow: Float

        /// `scene` is how much of the scene is used, across and down.
        init(_ look: LiveLook, for picture: CVPixelBuffer, scene: SIMD2<Float>) {
            let matrix = CVBufferCopyAttachment(picture, kCVImageBufferYCbCrMatrixKey, nil) as? String
            let isOld = matrix == kCVImageBufferYCbCrMatrix_ITU_R_601_4 as String
            size = [Float(LivePath.width), Float(LivePath.height)]
            crop = LivePath.crop(
                width: CVPixelBufferGetWidth(picture), height: CVPixelBufferGetHeight(picture))
            sceneCrop = scene
            weights = isOld ? [0.299, 0.114] : [0.2126, 0.0722]
            range = [16.0 / 255, 255.0 / 219, 255.0 / 224, look.mirrored ? 1 : 0]
            (edge, grow) = (look.edge, look.grow)
            (match, rim, shadow) = (look.match, look.rim, look.shadow)
        }
    }

    /// People and scene are put together at this size, then enlarged for a 5K screen.
    static let width = 2560
    static let height = 1440
    static let enlarged = 2
    private static let mostEffects = 8
    /// Every group of numbers for a shader starts at a multiple of this many bytes.
    private static let slot = 256

    private let engine: Engine
    private let device: any MTLDevice
    private let queue: any MTL4CommandQueue
    private let allocator: any MTL4CommandAllocator
    private let commands: any MTL4CommandBuffer
    private let arguments: any MTL4ArgumentTable
    private let numbers: any MTLBuffer
    private let clock: any MTL4CounterHeap
    private let ticksPerMillisecond: Double
    private let planes: CVMetalTextureCache

    private let cutout: LiveCutout
    private let compose: any MTLComputePipelineState
    private let show: any MTLComputePipelineState
    private let scaler: any MTL4FXSpatialScaler

    private let first: any MTLTexture
    private let second: any MTLTexture
    private let large: any MTLTexture
    /// Metal 4 does not track memory by itself: what every picture needs, and what one needs.
    private let always: any MTLResidencySet
    private let once: any MTLResidencySet

    private var scene: Picture
    private var sceneNeedsCopies = true
    private var effects: [(effect: Effect, values: [Float])] = []
    private var isDrawing = false
    private var knownScreen: ObjectIdentifier?

    public init(scene image: CGImage) throws {
        let engine = try Engine()
        let device = engine.device
        guard MTLFXSpatialScalerDescriptor.supportsMetal4FX(device),
            let queue = device.makeMTL4CommandQueue(),
            let allocator = device.makeCommandAllocator(),
            let commands = device.makeCommandBuffer(),
            let numbers = device.makeBuffer(
                length: Self.slot * (2 + Self.mostEffects), options: .storageModeShared)
        else { throw RenderError.noMetal4 }

        let table = MTL4ArgumentTableDescriptor()
        table.maxBufferBindCount = 2
        table.maxTextureBindCount = LiveCutout.mostTextures
        arguments = try device.makeArgumentTable(descriptor: table)

        let times = MTL4CounterHeapDescriptor()
        times.type = .timestamp
        times.count = LiveStage.allCases.count + 1
        clock = try device.makeCounterHeap(descriptor: times)
        ticksPerMillisecond = Double(device.queryTimestampFrequency()) / 1000

        var cache: CVMetalTextureCache?
        CVMetalTextureCacheCreate(nil, nil, device, nil, &cache)
        guard let cache else { throw RenderError.picture }
        planes = cache

        guard let file = Bundle.module.url(forResource: "Live", withExtension: "metal")
        else { throw RenderError.noKernel }
        let name = file.lastPathComponent
        let library = try engine.compiler.library(String(contentsOf: file, encoding: .utf8), file: name)
        compose = try engine.compiler.pipeline("compose", in: library, file: name)
        show = try engine.compiler.pipeline("show", in: library, file: name)

        let size = MTLFXSpatialScalerDescriptor()
        size.inputWidth = Self.width
        size.inputHeight = Self.height
        size.outputWidth = Self.width * Self.enlarged
        size.outputHeight = Self.height * Self.enlarged
        size.colorTextureFormat = Picture.format
        size.outputTextureFormat = Picture.format
        size.colorProcessingMode = .linear
        guard let scaler = size.makeSpatialScaler(device: device, compiler: engine.compiler.metal)
        else { throw RenderError.noMetal4 }
        self.scaler = scaler

        func texture(_ scale: Int, levels: Bool = false, usage: MTLTextureUsage = []) throws -> any MTLTexture {
            let description = MTLTextureDescriptor.texture2DDescriptor(
                pixelFormat: Picture.format, width: Self.width * scale,
                height: Self.height * scale, mipmapped: levels)
            description.usage = usage.union([.shaderRead, .shaderWrite])
            description.storageMode = .private
            guard let texture = device.makeTexture(descriptor: description) else {
                throw RenderError.picture
            }
            return texture
        }
        cutout = try LiveCutout(into: texture(1, levels: true), device: device) {
            try engine.compiler.pipeline($0, in: library, file: name)
        }
        first = try texture(1, usage: scaler.colorTextureUsage)
        second = try texture(1, usage: scaler.colorTextureUsage)
        large = try texture(Self.enlarged, usage: scaler.outputTextureUsage)

        always = try device.makeResidencySet(descriptor: MTLResidencySetDescriptor())
        always.addAllocations(cutout.textures)
        always.addAllocations([first, second, large, numbers])
        always.commit()
        once = try device.makeResidencySet(descriptor: MTLResidencySetDescriptor())

        scene = try Picture(image, levels: true, device: device)
        self.engine = engine
        self.device = device
        self.queue = queue
        self.allocator = allocator
        self.commands = commands
        self.numbers = numbers
    }

    public func setScene(_ image: CGImage) throws {
        scene = try Picture(image, levels: true, device: device)
        sceneNeedsCopies = true
    }

    /// Effects run in this order. `values` follow the order of an effect's sliders.
    public func setEffects(_ list: [(files: EffectFiles, values: [Float]?)]) throws {
        guard list.count <= Self.mostEffects else { throw RenderError.gpu("effects") }
        effects = try list.map { files, values in
            let effect = try engine.load(files)
            let values = values ?? effect.info.defaults
            guard values.count == effect.info.sliders.count else {
                throw RenderError.sliderCount(shader: effect.info.sliders.count, info: values.count)
            }
            return (effect, values)
        }
    }

    /// Draws one picture and returns when the GPU is done. Wait for it before drawing the next.
    /// `onScreen` gets the moment the picture appeared, on the clock of `CACurrentMediaTime`.
    public func draw(
        _ input: Input, look: LiveLook, time: Double = 0, on screen: LiveScreen? = nil,
        onScreen: (@Sendable (Double) -> Void)? = nil
    ) async throws -> LiveReport {
        guard !isDrawing else { throw RenderError.gpu("busy") }
        isDrawing = true
        defer { isDrawing = false }
        // Both may be replaced while this picture waits for the GPU, which does not hold on to
        // what it uses.
        let (scene, effects) = (scene, effects)
        let needsCopies = sceneNeedsCopies
        sceneNeedsCopies = false

        let luma = try plane(0, of: input.picture, format: .r8Unorm)
        let chroma = try plane(1, of: input.picture, format: .rg8Unorm)
        let mask = try plane(0, of: input.mask, format: .r8Unorm)
        write(look, for: input.picture)
        write(time)

        // The GPU is done with the picture before this one, so its memory can be let go.
        once.removeAllAllocations()
        once.addAllocations([luma.texture, chroma.texture, mask.texture, scene.texture])
        once.commit()
        clock.invalidateCounterRange(0..<clock.count)
        allocator.reset()

        commands.beginCommandBuffer(allocator: allocator)
        commands.useResidencySets([always, once])
        commands.writeTimestamp(counterHeap: clock, index: 0)
        try stage(.cutout) { encoder in
            let steps = cutout.steps(
                luma: luma.texture, chroma: chroma.texture, mask: mask.texture)
            for (index, step) in steps.enumerated() {
                if index > 0 { waitInside(encoder) }
                run(step.pipeline, step.textures, encoder)
            }
        }
        try stage(.copies) { encoder in
            encoder.generateMipmaps(texture: cutout.people)
            if needsCopies { encoder.generateMipmaps(texture: scene.texture) }
        }
        try stage(.compose) { encoder in
            run(compose, [cutout.people, scene.texture, first], encoder)
        }
        var (finished, spare) = (first, second)
        try stage(.effects) { encoder in
            for (index, item) in effects.enumerated() {
                if index > 0 { waitInside(encoder) }
                run(item.effect.pipeline, [finished, spare], slots: [1, 2 + index], encoder)
                swap(&finished, &spare)
            }
        }
        scaler.colorTexture = finished
        scaler.inputContentWidth = Self.width
        scaler.inputContentHeight = Self.height
        scaler.outputTexture = large
        scaler.encode(commandBuffer: commands)
        commands.writeTimestamp(counterHeap: clock, index: LiveStage.upscale.rawValue + 1)

        // Asked for as late as possible: it may have to wait for the screen.
        let drawable = screen.flatMap(nextDrawable)
        try stage(.show) { encoder in
            if let drawable { run(show, [large, drawable.texture], encoder) }
        }
        commands.endCommandBuffer()
        if let onScreen, let drawable {
            drawable.addPresentedHandler { @Sendable shown in
                // Zero means the picture never reached the screen.
                if shown.presentedTime > 0 { onScreen(shown.presentedTime) }
            }
        }
        try await commitAndWait(showing: drawable)
        withExtendedLifetime((luma, chroma, mask, scene, effects)) {}
        return try report()
    }

    /// The picture before it is enlarged, for tests.
    func picture() async throws -> Picture {
        let copy = try Picture(width: Self.width, height: Self.height, device: device)
        let memory = try device.makeResidencySet(descriptor: MTLResidencySetDescriptor())
        memory.addAllocation(copy.texture)
        memory.commit()
        allocator.reset()
        commands.beginCommandBuffer(allocator: allocator)
        commands.useResidencySets([always, memory])
        guard let encoder = commands.makeComputeCommandEncoder() else {
            commands.endCommandBuffer()
            throw RenderError.gpu("encoder")
        }
        encoder.copy(
            sourceTexture: effects.count % 2 == 0 ? first : second, destinationTexture: copy.texture)
        encoder.endEncoding()
        commands.endCommandBuffer()
        try await commitAndWait(showing: nil)
        return copy
    }

    // MARK: - One stage

    /// Every stage waits for the one before it, and its end time is written down.
    private func stage(_ stage: LiveStage, _ body: (any MTL4ComputeCommandEncoder) -> Void) throws {
        guard let encoder = commands.makeComputeCommandEncoder() else {
            commands.endCommandBuffer()
            throw RenderError.gpu("encoder")
        }
        encoder.barrier(
            afterQueueStages: .all, beforeStages: [.dispatch, .blit], visibilityOptions: .device)
        body(encoder)
        encoder.barrier(
            afterStages: [.dispatch, .blit], beforeQueueStages: .all, visibilityOptions: .device)
        encoder.endEncoding()
        commands.writeTimestamp(counterHeap: clock, index: stage.rawValue + 1)
    }

    /// What comes next in the same stage reads what was written so far.
    private func waitInside(_ encoder: any MTL4ComputeCommandEncoder) {
        encoder.barrier(
            afterEncoderStages: .dispatch, beforeEncoderStages: .dispatch, visibilityOptions: .device)
    }

    /// Runs once for every pixel of the last texture.
    private func run(
        _ pipeline: any MTLComputePipelineState, _ textures: [any MTLTexture], slots: [Int] = [0],
        _ encoder: any MTL4ComputeCommandEncoder
    ) {
        for (index, texture) in textures.enumerated() {
            arguments.setTexture(texture.gpuResourceID, index: index)
        }
        for (index, slot) in slots.enumerated() {
            arguments.setAddress(numbers.gpuAddress + UInt64(slot * Self.slot), index: index)
        }
        guard let result = textures.last else { return }
        encoder.setComputePipelineState(pipeline)
        encoder.setArgumentTable(arguments)
        let across = pipeline.threadExecutionWidth
        encoder.dispatchThreads(
            threadsPerGrid: MTLSize(width: result.width, height: result.height, depth: 1),
            threadsPerThreadgroup: MTLSize(
                width: across, height: pipeline.maxTotalThreadsPerThreadgroup / across, depth: 1))
    }

    // MARK: - What goes in

    /// A view into the camera's own memory, nothing is copied.
    private func plane(
        _ index: Int, of buffer: CVPixelBuffer, format: MTLPixelFormat
    ) throws -> (texture: any MTLTexture, owner: CVMetalTexture) {
        let isPlanar = CVPixelBufferIsPlanar(buffer)
        guard index == 0 || (isPlanar && index < CVPixelBufferGetPlaneCount(buffer)) else {
            throw RenderError.picture
        }
        let width = isPlanar ? CVPixelBufferGetWidthOfPlane(buffer, index) : CVPixelBufferGetWidth(buffer)
        let height = isPlanar ? CVPixelBufferGetHeightOfPlane(buffer, index) : CVPixelBufferGetHeight(buffer)
        var owner: CVMetalTexture?
        CVMetalTextureCacheCreateTextureFromImage(
            nil, planes, buffer, nil, format, width, height, index, &owner)
        guard let owner, let texture = CVMetalTextureGetTexture(owner) else {
            throw RenderError.picture
        }
        return (texture, owner)
    }

    private func write(_ look: LiveLook, for picture: CVPixelBuffer) {
        let value = Numbers(
            look, for: picture, scene: Self.crop(width: scene.width, height: scene.height))
        numbers.contents().storeBytes(of: value, as: Numbers.self)
    }

    private func write(_ time: Double) {
        let common = Engine.Common(
            size: [Float(Self.width), Float(Self.height)], time: Float(time),
            scale: Float(Self.height) / 1000)
        numbers.contents().storeBytes(of: common, toByteOffset: Self.slot, as: Engine.Common.self)
        for (index, item) in effects.enumerated() {
            for (place, value) in item.values.enumerated() {
                numbers.contents().storeBytes(
                    of: value, toByteOffset: Self.slot * (2 + index) + place * 4, as: Float.self)
            }
        }
    }

    /// The part of a picture that fills the screen without stretching.
    static func crop(width: Int, height: Int) -> SIMD2<Float> {
        let shape = Float(width) / Float(height)
        let wanted = Float(Self.width) / Float(Self.height)
        return shape > wanted ? [wanted / shape, 1] : [1, shape / wanted]
    }

    // MARK: - Screen and GPU

    private func nextDrawable(of screen: LiveScreen) -> (any CAMetalDrawable)? {
        if knownScreen != ObjectIdentifier(screen) {
            queue.addResidencySet(screen.layer.residencySet)
            knownScreen = ObjectIdentifier(screen)
        }
        return screen.layer.nextDrawable()
    }

    private func commitAndWait(showing drawable: (any CAMetalDrawable)?) async throws {
        if let drawable { queue.waitForDrawable(drawable) }
        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, any Error>) in
            let options = MTL4CommitOptions()
            options.addFeedbackHandler { @Sendable feedback in
                if let error = feedback.error {
                    done.resume(throwing: RenderError.gpu(error.localizedDescription))
                } else {
                    done.resume()
                }
            }
            queue.commit([commands], options: options)
            if let drawable {
                queue.signalDrawable(drawable)
                drawable.present()
            }
        }
    }

    private func report() throws -> LiveReport {
        let size = MemoryLayout<MTL4TimestampHeapEntry>.stride
        guard let data = try clock.resolveCounterRange(0..<clock.count),
            data.count >= clock.count * size
        else { throw RenderError.gpu("timestamps") }
        let times = data.withUnsafeBytes { bytes in
            (0..<clock.count).map {
                Double(
                    bytes.loadUnaligned(fromByteOffset: $0 * size, as: MTL4TimestampHeapEntry.self)
                        .timestamp)
            }
        }
        return LiveReport(
            stages: zip(times, times.dropFirst()).map { max(0, $1 - $0) / ticksPerMillisecond })
    }
}
