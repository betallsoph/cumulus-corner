import BoothFaces
import BoothMatte
import BoothRender
import CoreGraphics
import CoreImage
import CoreVideo

/// Puts photos in front of a scene with the same steps as the mirror, so a print looks like what
/// the customers saw. A photo has more pixels, and no next picture is waiting for it.
public actor ScenePhotos {
    public enum Problem: Error { case cannotConvert }

    /// A new one for every photo: Vision remembers the picture before, and the next photo is
    /// another pose.
    private let matte: @Sendable () -> any Matte
    private let colors = CIContext()
    /// Kept, because the photos of one visit have the same size and mostly the same scene.
    private var last: (size: LivePath.Size, scene: CGImage, front: CGImage?, path: LivePath)?

    public init(matte: @escaping @Sendable () -> any Matte) {
        self.matte = matte
    }

    /// The largest part of the photo that has this shape (width divided by height), as 8-bit
    /// Display P3. `front` lies over the people, see `LivePath.setScene`. Give it the
    /// same `look` as the mirror.
    public func photo(
        _ photo: CGImage, in scene: CGImage, front: CGImage? = nil, shape: Double,
        look: LiveLook = LiveLook()
    ) async throws -> CGImage {
        let input = try await Self.input(photo, matte(), colors, findsFaces: look.skin > 0 || front != nil)
        let size = LivePath.Size(shape: shape, width: photo.width, height: photo.height)
        let path = try await path(for: size, scene, front)
        _ = try await path.draw(input, look: look)
        return try Self.forFile(await path.picture().image())
    }

    /// Lets go of a few hundred megabytes between two visits.
    public func clear() {
        last = nil
    }

    private func path(
        for size: LivePath.Size, _ scene: CGImage, _ front: CGImage?
    ) async throws -> LivePath {
        let path: LivePath
        if let last, last.size == size {
            path = last.path
            if last.scene !== scene || last.front !== front {
                try await path.setScene(scene, front: front)
            }
        } else {
            clear()
            path = try LivePath(scene: scene, front: front, size: size, isForScreen: false)
        }
        last = (size, scene, front, path)
        return path
    }

    private static func input(
        _ photo: CGImage, _ matte: any Matte, _ colors: CIContext, findsFaces: Bool
    ) async throws -> LivePath.Input {
        let picture = try cameraPicture(photo, colors)
        let mask = try await matte.mask(of: picture)
        var faces: [LiveFace] = []
        if findsFaces {
            // Rather a photo with rough skin and an arm over a face than no photo.
            do {
                faces = try await FaceFinder().faces(in: picture)
            } catch {
                log.error("no faces in a photo: \(String(describing: error), privacy: .public)")
            }
        }
        return LivePath.Input(picture: picture, mask: mask.pixelBuffer, faces: faces)
    }

    /// The photo in the camera's own format, which is what Vision and `LivePath` take.
    static func cameraPicture(_ photo: CGImage, _ colors: CIContext) throws -> CVPixelBuffer {
        let options =
            [
                kCVPixelBufferIOSurfacePropertiesKey: [String: Any](),
                kCVPixelBufferMetalCompatibilityKey: true,
            ] as CFDictionary
        var created: CVPixelBuffer?
        // Even, because two pixels share one color.
        CVPixelBufferCreate(
            nil, photo.width / 2 * 2, photo.height / 2 * 2,
            kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, options, &created)
        // The primaries of the camera's color space, with the curve `toLight` in Shared.h undoes.
        guard let picture = created, let space = CGColorSpace(name: CGColorSpace.sRGB) else {
            throw Problem.cannotConvert
        }
        CVBufferSetAttachment(
            picture, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2,
            .shouldPropagate)
        colors.render(
            CIImage(cgImage: photo), to: picture,
            bounds: CGRect(
                x: 0, y: 0, width: CVPixelBufferGetWidth(picture),
                height: CVPixelBufferGetHeight(picture)),
            colorSpace: space)
        return picture
    }

    /// From the GPU's own numbers to what image files hold.
    static func forFile(_ picture: CGImage) throws -> CGImage {
        guard let space = CGColorSpace(name: CGColorSpace.displayP3),
            let context = CGContext(
                data: nil, width: picture.width, height: picture.height, bitsPerComponent: 8,
                bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        else { throw Problem.cannotConvert }
        context.draw(picture, in: CGRect(x: 0, y: 0, width: picture.width, height: picture.height))
        guard let copy = context.makeImage() else { throw Problem.cannotConvert }
        return copy
    }
}
