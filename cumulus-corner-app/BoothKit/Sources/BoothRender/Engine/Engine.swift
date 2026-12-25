import CoreGraphics
import Foundation
import Metal

/// Compiles effects from their text and runs them on the GPU with Metal 4.
/// Use one engine from one thread; `run` waits for the GPU.
public final class Engine {
    /// The same layout as `Common` in Shared.h.
    private struct Common {
        var size: SIMD2<Float>
        var time: Float
        var scale: Float
    }

    public struct Result {
        public let picture: Picture
        public let gpuMilliseconds: Double
    }

    private static let slidersOffset = 256
    private static let mostSliders = 64

    private let device: any MTLDevice
    private let queue: any MTL4CommandQueue
    private let compiler: any MTL4Compiler
    private let allocator: any MTL4CommandAllocator
    private let commands: any MTL4CommandBuffer
    private let arguments: any MTL4ArgumentTable
    private let numbers: any MTLBuffer
    private let sharedText: String

    public static var isSupported: Bool {
        MTLCreateSystemDefaultDevice()?.supportsFamily(.metal4) == true
    }

    public init() throws {
        guard let device = MTLCreateSystemDefaultDevice(), device.supportsFamily(.metal4),
            let queue = device.makeMTL4CommandQueue(),
            let allocator = device.makeCommandAllocator(),
            let commands = device.makeCommandBuffer(),
            let numbers = device.makeBuffer(
                length: Self.slidersOffset + Self.mostSliders * 4, options: .storageModeShared)
        else { throw RenderError.noMetal4 }
        let table = MTL4ArgumentTableDescriptor()
        table.maxBufferBindCount = 2
        table.maxTextureBindCount = 2
        self.device = device
        self.queue = queue
        self.allocator = allocator
        self.commands = commands
        self.numbers = numbers
        compiler = try device.makeCompiler(descriptor: MTL4CompilerDescriptor())
        arguments = try device.makeArgumentTable(descriptor: table)
        guard let shared = Bundle.module.url(forResource: "Shared", withExtension: "h", subdirectory: "Shared")
        else { throw RenderError.noKernel }
        sharedText = try String(contentsOf: shared, encoding: .utf8)
    }

    public func load(_ files: EffectFiles) throws -> Effect {
        try compile(
            String(contentsOf: files.shader, encoding: .utf8),
            file: files.shader.lastPathComponent, info: EffectInfo(json: Data(contentsOf: files.info)))
    }

    public func compile(_ text: String, file: String, info: EffectInfo) throws -> Effect {
        let source = MTL4LibraryDescriptor()
        // `#line` makes the compiler count lines from the top of the effect's own file.
        source.source = sharedText + "\n#line 1 \"\(file)\"\n" + text
        source.name = file
        let library: any MTLLibrary
        do {
            library = try compiler.makeLibrary(descriptor: source)
        } catch {
            throw RenderError.shader(message: error.localizedDescription, file: file)
        }
        guard library.functionNames.contains("effect") else { throw RenderError.noKernel }

        let function = MTL4LibraryFunctionDescriptor()
        function.library = library
        function.name = "effect"
        let description = MTL4ComputePipelineDescriptor()
        description.computeFunctionDescriptor = function
        let options = MTL4PipelineOptions()
        options.shaderReflection = [.bindingInfo, .bufferTypeInfo]
        description.options = options
        let pipeline: any MTLComputePipelineState
        do {
            pipeline = try compiler.makeComputePipelineState(descriptor: description)
        } catch {
            throw RenderError.shader(message: error.localizedDescription, file: file)
        }
        let sliders = pipeline.reflection?.bindings.first { $0.type == .buffer && $0.index == 1 }
        let count = ((sliders as? any MTLBufferBinding)?.bufferDataSize ?? 0) / 4
        guard count == info.sliders.count, count <= Self.mostSliders else {
            throw RenderError.sliderCount(shader: count, info: info.sliders.count)
        }
        return Effect(info: info, pipeline: pipeline)
    }

    public func picture(_ image: CGImage) throws -> Picture {
        try Picture(image, device: device)
    }

    /// `values` follow the order of the sliders. The source picture is not changed.
    public func run(_ effect: Effect, on source: Picture, values: [Float], time: Float = 0) throws -> Result {
        guard values.count == effect.info.sliders.count else {
            throw RenderError.sliderCount(shader: effect.info.sliders.count, info: values.count)
        }
        let result = try Picture(width: source.width, height: source.height, device: device)
        let common = Common(
            size: [Float(source.width), Float(source.height)], time: time,
            scale: Float(source.height) / 1000)
        numbers.contents().storeBytes(of: common, as: Common.self)
        for (index, value) in values.enumerated() {
            numbers.contents().storeBytes(
                of: value, toByteOffset: Self.slidersOffset + index * 4, as: Float.self)
        }
        arguments.setAddress(numbers.gpuAddress, index: 0)
        arguments.setAddress(numbers.gpuAddress + UInt64(Self.slidersOffset), index: 1)
        arguments.setTexture(source.texture.gpuResourceID, index: 0)
        arguments.setTexture(result.texture.gpuResourceID, index: 1)

        // Metal 4 does not track memory by itself: everything the shader touches is listed here.
        let memory = try device.makeResidencySet(descriptor: MTLResidencySetDescriptor())
        memory.addAllocations([source.texture, result.texture, numbers])
        memory.commit()

        allocator.reset()
        commands.beginCommandBuffer(allocator: allocator)
        commands.useResidencySet(memory)
        guard let encoder = commands.makeComputeCommandEncoder() else {
            commands.endCommandBuffer()
            throw RenderError.gpu("encoder")
        }
        encoder.setComputePipelineState(effect.pipeline)
        encoder.setArgumentTable(arguments)
        let across = effect.pipeline.threadExecutionWidth
        encoder.dispatchThreads(
            threadsPerGrid: MTLSize(width: source.width, height: source.height, depth: 1),
            threadsPerThreadgroup: MTLSize(
                width: across, height: effect.pipeline.maxTotalThreadsPerThreadgroup / across,
                depth: 1))
        encoder.endEncoding()
        commands.endCommandBuffer()
        return Result(picture: result, gpuMilliseconds: try commitAndWait())
    }

    private func commitAndWait() throws -> Double {
        final class Report: @unchecked Sendable {
            var seconds = 0.0
            var problem: String?
        }
        let report = Report()
        let done = DispatchSemaphore(value: 0)
        let options = MTL4CommitOptions()
        options.addFeedbackHandler { feedback in
            report.seconds = feedback.gpuEndTime - feedback.gpuStartTime
            report.problem = feedback.error?.localizedDescription
            done.signal()
        }
        queue.commit([commands], options: options)
        done.wait()
        if let problem = report.problem { throw RenderError.gpu(problem) }
        return report.seconds * 1000
    }
}
