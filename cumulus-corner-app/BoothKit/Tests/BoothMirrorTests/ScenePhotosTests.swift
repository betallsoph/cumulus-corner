import BoothMatte
import BoothRender
import CoreGraphics
import CoreImage
import CoreVideo
import Testing
@testable import BoothMirror

private func flat(_ colors: [CGColor], width: Int, height: Int, across: Bool = true) -> CGImage {
    let context = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    for (index, color) in colors.enumerated() {
        context.setFillColor(color)
        let part = CGFloat(index) / CGFloat(colors.count)
        context.fill(
            across
                ? CGRect(x: part * CGFloat(width), y: 0, width: CGFloat(width), height: CGFloat(height))
                : CGRect(x: 0, y: part * CGFloat(height), width: CGFloat(width), height: CGFloat(height)))
    }
    return context.makeImage()!
}

private let red = CGColor(srgbRed: 1, green: 0, blue: 0, alpha: 1)
private let green = CGColor(srgbRed: 0, green: 1, blue: 0, alpha: 1)
private let blue = CGColor(srgbRed: 0, green: 0, blue: 1, alpha: 1)
private let white = CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1)
private let black = CGColor(srgbRed: 0, green: 0, blue: 0, alpha: 1)

/// Turning a photo into the camera's own format, on any Mac.
struct CameraPictureTests {
    /// Brightness and the two color numbers at a place from 0 to 1, counted from the top left.
    private func numbers(_ picture: CVPixelBuffer, _ x: Double, _ y: Double) throws -> [Int] {
        CVPixelBufferLockBaseAddress(picture, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(picture, .readOnly) }
        let column = Int(x * Double(CVPixelBufferGetWidth(picture)))
        let row = Int(y * Double(CVPixelBufferGetHeight(picture)))
        let luma = try #require(CVPixelBufferGetBaseAddressOfPlane(picture, 0))
            .assumingMemoryBound(to: UInt8.self)
        let chroma = try #require(CVPixelBufferGetBaseAddressOfPlane(picture, 1))
            .assumingMemoryBound(to: UInt8.self)
        let color = row / 2 * CVPixelBufferGetBytesPerRowOfPlane(picture, 1) + column / 2 * 2
        return [
            Int(luma[row * CVPixelBufferGetBytesPerRowOfPlane(picture, 0) + column]),
            Int(chroma[color]), Int(chroma[color + 1]),
        ]
    }

    private func isNear(_ found: [Int], _ wanted: [Int]) -> Bool {
        zip(found, wanted).allSatisfy { abs($0 - $1) <= 2 }
    }

    @Test func colorsAreThoseOfTheCamera() throws {
        // An odd width: the last column has no partner to share its color with.
        let photo = flat([red, blue], width: 641, height: 360)
        let picture = try ScenePhotos.cameraPicture(photo, CIContext())
        #expect(CVPixelBufferGetWidth(picture) == 640)
        // The same numbers as the drawn camera, which follow Rec. 709.
        let (left, right) = try (numbers(picture, 0.25, 0.5), numbers(picture, 0.75, 0.5))
        #expect(isNear(left, [63, 102, 240]), "\(left)")
        #expect(isNear(right, [32, 240, 118]), "\(right)")
    }

    @Test func theTopStaysOnTop() throws {
        // Core Graphics starts at the bottom, so white is the upper half.
        let photo = flat([black, white], width: 640, height: 360, across: false)
        let picture = try ScenePhotos.cameraPicture(photo, CIContext())
        #expect(try numbers(picture, 0.5, 0.1)[0] > 230)
        #expect(try numbers(picture, 0.5, 0.9)[0] < 20)
    }
}

/// Skipped, and printed as skipped, only on a machine without a Metal 4 GPU.
@Suite(.serialized, .enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct ScenePhotosTests {
    private func pixel(_ picture: CGImage, _ x: Double) throws -> [UInt8] {
        let context = try #require(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        let place = CGRect(
            x: Int(x * Double(picture.width)), y: picture.height / 2, width: 1, height: 1)
        context.draw(
            try #require(picture.cropping(to: place)), in: CGRect(x: 0, y: 0, width: 1, height: 1))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        return (0..<3).map { bytes[$0] }
    }

    /// The fake person is the red left half; the blue half has to go.
    @Test func theRoomBehindPeopleBecomesTheScene() async throws {
        let photos = ScenePhotos { FakeMatte() }
        let photo = flat([red, blue], width: 1920, height: 1080)
        let scene = flat([green], width: 900, height: 600)
        let finished = try await photos.photo(photo, in: scene, shape: 1.5)
        #expect(finished.width == 1620 && finished.height == 1080)
        #expect(finished.bitsPerComponent == 8)
        let person = try pixel(finished, 0.2)
        #expect(person[0] > 150 && person[1] < 60 && person[2] < 60, "\(person)")
        let back = try pixel(finished, 0.9)
        #expect(back[1] > 220 && back[0] < 60 && back[2] < 60, "\(back)")

        // Another scene for the next photo, on the same path.
        let next = try await photos.photo(
            photo, in: flat([white], width: 900, height: 600), shape: 1.5)
        #expect(try pixel(next, 0.9).allSatisfy { $0 > 240 })

        // The same scene again, now with something in front of the people, and then without it.
        let context = try #require(
            CGContext(
                data: nil, width: 900, height: 600, bitsPerComponent: 8, bytesPerRow: 0,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.setFillColor(blue)
        context.fill(CGRect(x: 90, y: 0, width: 180, height: 600))
        let arm = try #require(context.makeImage())
        let covered = try await photos.photo(photo, in: scene, front: arm, shape: 1.5)
        #expect(try pixel(covered, 0.2)[2] > 220)
        #expect(try pixel(covered, 0.2)[0] < 60)
        #expect(try pixel(covered, 0.4)[0] > 150)
        #expect(try pixel(try await photos.photo(photo, in: scene, shape: 1.5), 0.2)[0] > 150)
        await photos.clear()
        let square = try await photos.photo(photo, in: scene, shape: 1)
        #expect(square.width == 1080 && square.height == 1080)
    }
}
