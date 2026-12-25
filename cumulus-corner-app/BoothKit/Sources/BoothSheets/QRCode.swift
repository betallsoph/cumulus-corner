import CoreGraphics
import CoreImage.CIFilterBuiltins
import Foundation

/// A QR code as plain squares, so it has sharp edges at every size.
public struct QRCode: Equatable, Sendable {
    /// White squares a phone needs around the code.
    static let quietZone = 4

    /// Squares along one side.
    public let size: Int
    /// Row by row from the top left corner.
    private let isBlack: [Bool]

    public init(_ text: String) throws {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(text.utf8)
        // Still readable with 15 percent of it damaged.
        filter.correctionLevel = "M"
        // One pixel for every square. The picture is tiny, so the GPU is not worth waking.
        let painter = CIContext(options: [.useSoftwareRenderer: true])
        guard let output = filter.outputImage,
            let picture = painter.createCGImage(output, from: output.extent),
            let squares = Self.darkPixels(of: picture)
        else { throw SheetError.cannotDraw }

        // The generator adds a white edge of its own. The three big corner marks touch the first
        // and the last black row and column, so those give the size of the code.
        let width = picture.width
        let black = squares.indices.filter { squares[$0] }
        guard let first = black.first, let last = black.last,
            let left = black.map({ $0 % width }).min()
        else { throw SheetError.cannotDraw }
        let top = first / width
        let size = last / width - top + 1
        guard left + size <= width else { throw SheetError.cannotDraw }
        self.size = size
        isBlack = (0..<size * size).map { squares[(top + $0 / size) * width + left + $0 % size] }
    }

    private static func darkPixels(of picture: CGImage) -> [Bool]? {
        guard
            let context = CGContext(
                data: nil, width: picture.width, height: picture.height, bitsPerComponent: 8,
                bytesPerRow: picture.width, space: CGColorSpaceCreateDeviceGray(),
                bitmapInfo: CGImageAlphaInfo.none.rawValue)
        else { return nil }
        context.interpolationQuality = .none
        context.draw(
            picture, in: CGRect(x: 0, y: 0, width: picture.width, height: picture.height))
        guard let pixels = context.data?.assumingMemoryBound(to: UInt8.self) else { return nil }
        return (0..<picture.width * picture.height).map { pixels[$0] < 128 }
    }

    /// Fills the place with white and draws the code in its middle. Every square gets the same
    /// whole number of pixels.
    func draw(in context: CGContext, place: CGRect) {
        context.setFillColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1))
        context.fill(place)
        let side = Int(min(place.width, place.height))
        let square = side / (size + 2 * Self.quietZone)
        let edge = (side - square * size) / 2
        context.setFillColor(CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1))
        for index in isBlack.indices where isBlack[index] {
            // Core Graphics counts from the bottom, the code from the top.
            let x = edge + index % size * square
            let y = side - edge - (index / size + 1) * square
            context.fill(
                CGRect(
                    x: place.minX + CGFloat(x), y: place.minY + CGFloat(y),
                    width: CGFloat(square), height: CGFloat(square)))
        }
    }

    /// For a screen, white edge included.
    public func picture(pixelsPerSquare: Int = 12) -> CGImage? {
        let side = (size + 2 * Self.quietZone) * pixelsPerSquare
        guard let space = CGColorSpace(name: CGColorSpace.sRGB),
            let context = CGContext(
                data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: 0,
                space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { return nil }
        draw(in: context, place: CGRect(x: 0, y: 0, width: side, height: side))
        return context.makeImage()
    }
}
