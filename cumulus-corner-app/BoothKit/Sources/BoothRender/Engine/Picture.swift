import CoreGraphics
import Foundation
import Metal

/// A picture on the GPU: linear Display P3, 16-bit floats. Nobody writes into it once it is
/// handed out, so any thread may read it.
public struct Picture: @unchecked Sendable {
    static let format = MTLPixelFormat.rgba16Float
    static let colorSpace = CGColorSpace(name: CGColorSpace.extendedLinearDisplayP3)!
    private static let layout =
        CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.floatComponents.rawValue
        | CGBitmapInfo.byteOrder16Little.rawValue

    let texture: any MTLTexture

    public var width: Int { texture.width }
    public var height: Int { texture.height }

    /// With `levels`, the GPU can fill in smaller and smaller copies of the picture.
    init(width: Int, height: Int, levels: Bool = false, device: any MTLDevice) throws {
        let description = MTLTextureDescriptor.texture2DDescriptor(
            pixelFormat: Self.format, width: width, height: height, mipmapped: levels)
        description.usage = [.shaderRead, .shaderWrite]
        description.storageMode = .shared
        guard let texture = device.makeTexture(descriptor: description) else {
            throw RenderError.picture
        }
        self.texture = texture
    }

    /// Converts from whatever color profile the image carries.
    init(_ image: CGImage, levels: Bool = false, device: any MTLDevice) throws {
        try self.init(width: image.width, height: image.height, levels: levels, device: device)
        guard
            let context = CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 16,
                bytesPerRow: width * 8, space: Self.colorSpace, bitmapInfo: Self.layout)
        else { throw RenderError.picture }
        context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
        guard let bytes = context.data else { throw RenderError.picture }
        texture.replace(
            region: MTLRegionMake2D(0, 0, width, height), mipmapLevel: 0, withBytes: bytes,
            bytesPerRow: width * 8)
    }

    /// Still linear Display P3; whoever draws it converts to the screen.
    public func image() throws -> CGImage {
        let row = width * 8
        var data = Data(count: row * height)
        data.withUnsafeMutableBytes {
            texture.getBytes(
                $0.baseAddress!, bytesPerRow: row, from: MTLRegionMake2D(0, 0, width, height),
                mipmapLevel: 0)
        }
        guard let provider = CGDataProvider(data: data as CFData),
            let image = CGImage(
                width: width, height: height, bitsPerComponent: 16, bitsPerPixel: 64,
                bytesPerRow: row, space: Self.colorSpace,
                bitmapInfo: CGBitmapInfo(rawValue: Self.layout), provider: provider, decode: nil,
                shouldInterpolate: true, intent: .defaultIntent)
        else { throw RenderError.picture }
        return image
    }
}
