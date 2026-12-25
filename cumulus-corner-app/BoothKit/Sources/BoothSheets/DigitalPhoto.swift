import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

public enum DigitalPhoto {
    /// The photo as a JPEG that every phone and page can open: full size, upright, and only the
    /// picture, without the place or anything else the camera wrote into the file.
    public static func jpeg(from file: Data) throws -> Data {
        guard let source = CGImageSourceCreateWithData(file as CFData, nil) else {
            throw SheetError.cannotRead
        }
        // Without a size limit this is the whole photo, already turned upright.
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
        ]
        guard let photo = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
        else { throw SheetError.cannotRead }

        let copy = NSMutableData()
        guard
            let writer = CGImageDestinationCreateWithData(
                copy, UTType.jpeg.identifier as CFString, 1, nil)
        else { throw SheetError.cannotDraw }
        let quality = [kCGImageDestinationLossyCompressionQuality: 0.92]
        CGImageDestinationAddImage(writer, photo, quality as CFDictionary)
        guard CGImageDestinationFinalize(writer) else { throw SheetError.cannotDraw }
        return copy as Data
    }
}
