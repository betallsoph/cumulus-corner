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
        /// Only needed when `wantsFaces` says so.
        public var faces: [LiveFace]

        public init(picture: CVPixelBuffer, mask: CVPixelBuffer, faces: [LiveFace] = []) {
            self.picture = picture
            self.mask = mask
            self.faces = faces
        }
    }

    /// How many pixels people and scene are put together at. The camera picture and the scene
    /// both lose what does not fit into this shape.
    public struct Size: Equatable, Sendable {
        public let width: Int
        public let height: Int

        /// The largest one of a shape (width divided by height) that fits. Without a limit it is
        /// what a mirror on a 5K screen needs.
        public init(shape: Double, width: Int = 2560, height: Int = 1440) {
            let (across, down) = (Double(width), Double(height))
            // Even, because camera pictures keep one color for two pixels.
            self.width = Int(min(across, down * shape) / 2) * 2
            self.height = Int(min(down, across / shape) / 2) * 2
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
        var finer: Float
        var front: Float
        var skin: Float

        /// `scene` is how much of the scene is used, across and down.
        init(
            _ look: LiveLook, for picture: CVPixelBuffer, size: Size, scene: SIMD2<Float>,
            hasFront: Bool = false
        ) {
            let matrix = CVBufferCopyAttachment(picture, kCVImageBufferYCbCrMatrixKey, nil) as? String
            let isOld = matrix == kCVImageBufferYCbCrMatrix_ITU_R_601_4 as String
            self.size = [Float(size.width), Float(size.height)]
            crop = LivePath.crop(
                width: CVPixelBufferGetWidth(picture), height: CVPixelBufferGetHeight(picture),
                to: size)
            sceneCrop = scene
            weights = isOld ? [0.299, 0.114] : [0.2126, 0.0722]
            range = [16.0 / 255, 255.0 / 219, 255.0 / 224, look.mirrored ? 1 : 0]
            (edge, grow) = (look.edge, look.grow)
            (match, rim, shadow) = (look.match, look.rim, look.shadow)
            finer = log2(self.size.y / 1440)
            front = hasFront ? 1 : 0
            skin = look.skin
        }
    }

    /// The mirror is this many times larger on a 5K screen.
    static let enlarged = 2
    private static let mostEffects = 8
    /// Every group of numbers for a shader starts at a multiple of this many bytes.
    private static let slot = 256
    /// The faces come after everything else.
    private static let faceSlot = 2 + mostEffects

    private let size: Size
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
    private let smoothSkin: any MTLComputePipelineState
    private let compose: any MTLComputePipelineState
    private let show: any MTLComputePipelineState

    private let first: any MTLTexture
    private let second: any MTLTexture
    /// Missing when nothing goes to a screen.
    private let large: (texture: any MTLTexture, scaler: any MTL4FXSpatialScaler)?
    /// Metal 4 does not track memory by itself: what every picture needs, and what one needs.
    private let always: any MTLResidencySet
    private let once: any MTLResidencySet

    private var scene: Picture
    /// What stands in front of the people, or `nothing`, one empty pixel.
    private var front: Picture
    private let nothing: Picture
    private var sceneNeedsCopies = true
    private var effects: [(effect: Effect, values: [Float])] = []
    private var isDrawing = false
    private var knownScreen: ObjectIdentifier?

    /// With `isForScreen` off, every picture stops at `size` and is only read with `picture`.
    public init(
        scene image: CGImage, front frontImage: CGImage? = nil,
        size: Size = Size(shape: 16.0 / 9), isForScreen: Bool = true
    ) throws {
        let engine = try Engine()
        let device = engine.device
        guard let queue = device.makeMTL4CommandQueue(),
            let allocator = device.makeCommandAllocator(),
            let commands = device.makeCommandBuffer(),
            let numbers = device.makeBuffer(
                length: Self.slot * Self.faceSlot + LiveFace.bytes, options: .storageModeShared)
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
        smoothSkin = try engine.compiler.pipeline("smoothSkin", in: library, file: name)
        compose = try engine.compiler.pipeline("compose", in: library, file: name)
        show = try engine.compiler.pipeline("show", in: library, file: name)

        let scaler = try isForScreen ? Self.scaler(for: size, engine) : nil
        func texture(_ scale: Int, levels: Bool = false, usage: MTLTextureUsage = []) throws -> any MTLTexture {
            let description = MTLTextureDescriptor.texture2DDescriptor(
                pixelFormat: Picture.format, width: size.width * scale,
                height: size.height * scale, mipmapped: levels)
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
        first = try texture(1, usage: scaler?.colorTextureUsage ?? [])
        second = try texture(1, usage: scaler?.colorTextureUsage ?? [])
        large = try scaler.map {
            (texture: try texture(Self.enlarged, usage: $0.outputTextureUsage), scaler: $0)
        }

        always = try device.makeResidencySet(descriptor: MTLResidencySetDescriptor())
        always.addAllocations(cutout.textures)
        always.addAllocations([first, second, numbers])
        if let large { always.addAllocation(large.texture) }
        always.commit()
        once = try device.makeResidencySet(descriptor: MTLResidencySetDescriptor())

        scene = try Picture(image, levels: true, device: device)
        let nothing = try Picture(width: 1, height: 1, device: device)
        front = try Self.front(frontImage, over: image, device) ?? nothing
        self.nothing = nothing
        self.size = size
        self.engine = engine
        self.device = device
        self.queue = queue
        self.allocator = allocator
        self.commands = commands
        self.numbers = numbers
    }

    private static func scaler(for size: Size, _ engine: Engine) throws -> any MTL4FXSpatialScaler {
        let description = MTLFXSpatialScalerDescriptor()
        description.inputWidth = size.width
        description.inputHeight = size.height
        description.outputWidth = size.width * enlarged
        description.outputHeight = size.height * enlarged
        description.colorTextureFormat = Picture.format
        description.outputTextureFormat = Picture.format
        description.colorProcessingMode = .linear
        guard MTLFXSpatialScalerDescriptor.supportsMetal4FX(engine.device),
            let scaler = description.makeSpatialScaler(
                device: engine.device, compiler: engine.compiler.metal)
        else { throw RenderError.noMetal4 }
        return scaler
    }

    /// Where the scene is see-through, the camera's own room shows, so a clear one gives the camera
    /// picture. `front` is what lies over the people but not over their faces, like the arm of a
    /// character on a shoulder: empty where they should be seen, and of the same shape as the scene,
    /// so both fit together.
    public func setScene(_ image: CGImage, front frontImage: CGImage? = nil) throws {
        let next = try Picture(image, levels: true, device: device)
        front = try Self.front(frontImage, over: image, device) ?? nothing
        scene = next
        sceneNeedsCopies = true
    }

    private var hasFront: Bool { front.texture !== nothing.texture }

    /// Skin is only smoothed in faces, and what stands in front never covers one.
    public func wantsFaces(_ look: LiveLook) -> Bool { look.skin > 0 || hasFront }

    private static func front(
        _ image: CGImage?, over scene: CGImage, _ device: any MTLDevice
    ) throws -> Picture? {
        guard let image else { return nil }
        // A difference of less than one pixel in height comes from rounding.
        let height = Double(image.width) * Double(scene.height) / Double(scene.width)
        guard abs(height - Double(image.height)) <= 1 else { throw RenderError.frontShape }
        return try Picture(image, device: device)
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
        let (scene, front, effects) = (scene, front, effects)
        let needsCopies = sceneNeedsCopies
        sceneNeedsCopies = false

        let luma = try plane(0, of: input.picture, format: .r8Unorm)
        let chroma = try plane(1, of: input.picture, format: .rg8Unorm)
        let mask = try plane(0, of: input.mask, format: .r8Unorm)
        write(look, for: input.picture)
        write(time)
        let isSmooth = look.skin > 0 && !input.faces.isEmpty
        write(input.faces)

        // The GPU is done with the picture before this one, so its memory can be let go.
        once.removeAllAllocations()
        once.addAllocations([luma.texture, chroma.texture, mask.texture, scene.texture, front.texture])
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
            if isSmooth {
                run(smoothSkin, [cutout.people, second], slots: [0, Self.faceSlot], encoder)
                waitInside(encoder)
            }
            run(
                compose,
                [
                    cutout.people, scene.texture, front.texture, isSmooth ? second : cutout.people,
                    luma.texture, chroma.texture, first,
                ],
                slots: [0, Self.faceSlot], encoder)
        }
        var (finished, spare) = (first, second)
        try stage(.effects) { encoder in
            for (index, item) in effects.enumerated() {
                if index > 0 { waitInside(encoder) }
                run(item.effect.pipeline, [finished, spare], slots: [1, 2 + index], encoder)
                swap(&finished, &spare)
            }
        }
        if let large {
            large.scaler.colorTexture = finished
            large.scaler.inputContentWidth = size.width
            large.scaler.inputContentHeight = size.height
            large.scaler.outputTexture = large.texture
            large.scaler.encode(commandBuffer: commands)
        }
        commands.writeTimestamp(counterHeap: clock, index: LiveStage.upscale.rawValue + 1)

        // Asked for as late as possible: it may have to wait for the screen.
        let drawable = screen.flatMap(nextDrawable)
        try stage(.show) { encoder in
            if let large, let drawable { run(show, [large.texture, drawable.texture], encoder) }
        }
        commands.endCommandBuffer()
        if let onScreen, let drawable {
            drawable.addPresentedHandler { @Sendable shown in
                // Zero means the picture never reached the screen.
                if shown.presentedTime > 0 { onScreen(shown.presentedTime) }
            }
        }
        try await commitAndWait(showing: drawable)
        withExtendedLifetime((luma, chroma, mask, scene, front, effects)) {}
        return try report()
    }

    /// The last picture that was drawn, in the true direction and before it is enlarged.
    public func picture() async throws -> Picture {
        let copy = try Picture(width: size.width, height: size.height, device: device)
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
            look, for: picture, size: size,
            scene: Self.crop(width: scene.width, height: scene.height, to: size),
            hasFront: hasFront)
        numbers.contents().storeBytes(of: value, as: Numbers.self)
    }

    private func write(_ faces: [LiveFace]) {
        for (index, value) in LiveFace.numbers(faces).enumerated() {
            numbers.contents().storeBytes(
                of: value, toByteOffset: Self.slot * Self.faceSlot + index * 16, as: SIMD4<Float>.self)
        }
    }

    private func write(_ time: Double) {
        let common = Engine.Common(
            size: [Float(size.width), Float(size.height)], time: Float(time),
            scale: Float(size.height) / 1000)
        numbers.contents().storeBytes(of: common, toByteOffset: Self.slot, as: Engine.Common.self)
        for (index, item) in effects.enumerated() {
            for (place, value) in item.values.enumerated() {
                numbers.contents().storeBytes(
                    of: value, toByteOffset: Self.slot * (2 + index) + place * 4, as: Float.self)
            }
        }
    }

    /// The part of a picture that fills `size` without stretching.
    static func crop(width: Int, height: Int, to size: Size) -> SIMD2<Float> {
        let shape = Float(width) / Float(height)
        let wanted = Float(size.width) / Float(size.height)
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
