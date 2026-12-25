import Foundation
import Metal

/// Turns the text of a `.metal` file into something the GPU can run.
struct ShaderCompiler {
    /// Stated here, so a new Xcode or macOS never changes how our shaders are read.
    static let language = MTLLanguageVersion.version4_1

    let metal: any MTL4Compiler
    private let sharedText: String

    init(device: any MTLDevice) throws {
        metal = try device.makeCompiler(descriptor: MTL4CompilerDescriptor())
        sharedText = try Self.sharedText()
    }

    static func sharedText() throws -> String {
        guard let shared = Bundle.module.url(forResource: "Shared", withExtension: "h", subdirectory: "Shared")
        else { throw RenderError.noKernel }
        return try String(contentsOf: shared, encoding: .utf8)
    }

    /// `#line` makes the compiler count lines from the top of the file itself.
    static func whole(_ text: String, file: String, shared: String) -> String {
        shared + "\n#line 1 \"\(file)\"\n" + text
    }

    static var options: MTLCompileOptions {
        let options = MTLCompileOptions()
        options.languageVersion = language
        return options
    }

    func library(_ text: String, file: String) throws -> any MTLLibrary {
        let source = MTL4LibraryDescriptor()
        source.source = Self.whole(text, file: file, shared: sharedText)
        source.name = file
        source.options = Self.options
        do {
            return try metal.makeLibrary(descriptor: source)
        } catch {
            throw RenderError.shader(message: error.localizedDescription, file: file)
        }
    }

    func pipeline(_ name: String, in library: any MTLLibrary, file: String) throws -> any MTLComputePipelineState {
        guard library.functionNames.contains(name) else { throw RenderError.noKernel }
        let function = MTL4LibraryFunctionDescriptor()
        function.library = library
        function.name = name
        let description = MTL4ComputePipelineDescriptor()
        description.computeFunctionDescriptor = function
        let options = MTL4PipelineOptions()
        options.shaderReflection = [.bindingInfo, .bufferTypeInfo]
        description.options = options
        do {
            return try metal.makeComputePipelineState(descriptor: description)
        } catch {
            throw RenderError.shader(message: error.localizedDescription, file: file)
        }
    }
}
