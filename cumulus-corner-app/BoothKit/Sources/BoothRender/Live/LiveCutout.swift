import Metal

/// The first part of the live picture: from the camera picture and its coarse mask to people with a
/// clean edge. What every step does is written next to its kernel in Live.metal.
///
/// It knows nothing of queues and encoders, so tests can run it on a Mac without Metal 4 too.
struct LiveCutout {
    /// Reads all textures but writes into the last ones; the very last sets how many pixels there are.
    struct Step {
        let pipeline: any MTLComputePipelineState
        let textures: [any MTLTexture]
    }

    /// The edge is worked out in pictures this many times smaller than the mirror. A photo of the
    /// same shape uses the same small pictures, however many pixels it has: a window counts its
    /// pixels, so in larger ones it would reach less far, and hair the mirror shows would be missing
    /// in the print.
    static let smaller = 4
    /// The most textures one step needs.
    static let mostTextures = 6

    /// People in their own colors, everything else empty.
    let people: any MTLTexture

    private let gather, sumAcross, fit, averageAcross, averageDown: any MTLComputePipelineState
    private let splitAcross, splitDown, cutout: any MTLComputePipelineState
    private let colors, guide, line, lineAcross: any MTLTexture
    private let person, personAcross, room, roomAcross: any MTLTexture
    /// Their differences are tiny, so 16 bits would not do.
    private let sums: [any MTLTexture]

    init(
        into people: any MTLTexture, device: any MTLDevice,
        pipeline: (String) throws -> any MTLComputePipelineState
    ) throws {
        let mirror = LivePath.Size(shape: Double(people.width) / Double(people.height))
        func texture(_ format: MTLPixelFormat) throws -> any MTLTexture {
            let description = MTLTextureDescriptor.texture2DDescriptor(
                pixelFormat: format, width: mirror.width / Self.smaller,
                height: mirror.height / Self.smaller, mipmapped: false)
            description.usage = [.shaderRead, .shaderWrite]
            description.storageMode = .private
            guard let texture = device.makeTexture(descriptor: description) else {
                throw RenderError.picture
            }
            return texture
        }
        self.people = people
        gather = try pipeline("gather")
        sumAcross = try pipeline("sumAcross")
        fit = try pipeline("fit")
        averageAcross = try pipeline("averageAcross")
        averageDown = try pipeline("averageDown")
        splitAcross = try pipeline("splitAcross")
        splitDown = try pipeline("splitDown")
        cutout = try pipeline("cutout")
        colors = try texture(.rgba16Float)
        guide = try texture(.rgba16Float)
        line = try texture(.rgba16Float)
        lineAcross = try texture(.rgba16Float)
        person = try texture(.rgba16Float)
        personAcross = try texture(.rgba16Float)
        room = try texture(.rgba16Float)
        roomAcross = try texture(.rgba16Float)
        sums = try (0..<4).map { _ in try texture(.rgba32Float) }
    }

    /// Everything it keeps, `people` too.
    var textures: [any MTLTexture] {
        [people, colors, guide, line, lineAcross, person, personAcross, room, roomAcross] + sums
    }

    /// One after the other: every step reads what the one before it wrote.
    func steps(luma: any MTLTexture, chroma: any MTLTexture, mask: any MTLTexture) -> [Step] {
        [
            Step(pipeline: gather, textures: [luma, chroma, mask, colors, guide]),
            Step(pipeline: sumAcross, textures: [guide] + sums),
            Step(pipeline: fit, textures: sums + [line]),
            Step(pipeline: averageAcross, textures: [line, lineAcross]),
            Step(pipeline: averageDown, textures: [lineAcross, line]),
            Step(pipeline: splitAcross, textures: [colors, guide, line, personAcross, roomAcross]),
            Step(pipeline: splitDown, textures: [personAcross, roomAcross, person, room]),
            Step(pipeline: cutout, textures: [luma, chroma, line, person, room, people]),
        ]
    }
}
