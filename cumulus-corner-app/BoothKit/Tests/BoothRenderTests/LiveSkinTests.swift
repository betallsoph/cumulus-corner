import CoreGraphics
import CoreVideo
import Metal
import Testing
@testable import BoothRender

/// Skin on drawn pictures where every pixel is known. Skipped, and printed as skipped, only on a
/// machine without a Metal 4 GPU.
@Suite(.serialized, .enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct LiveSkinTests {
    private static let (width, height) = (1280, 720)
    /// In pixels of the camera picture.
    private static let face = CGRect(x: 540, y: 220, width: 200, height: 240)
    private static let eye = CGRect(x: 580, y: 290, width: 40, height: 24)

    /// What is where. Everything has fine spots, 4 pixels wide, that a smooth surface has not.
    private enum Part: CaseIterable { case cheek, eye, shirt, hair, wall }

    private static func part(_ x: Int, _ y: Int) -> Part {
        let spot = CGPoint(x: x, y: y)
        if eye.contains(spot) { return .eye }
        // Light and dark things close to the face, and skin color far away from it.
        if y > 480 { return .shirt }
        if y < 190 { return .hair }
        return x < 360 ? .wall : .cheek
    }

    /// The middle of each part, in camera pixels.
    private static let middles: [Part: (x: Int, y: Int)] = [
        .cheek: (640, 400), .eye: (600, 302), .shirt: (640, 505), .hair: (640, 165), .wall: (180, 360),
    ]

    private func input(faces: [LiveFace]) throws -> LivePath.Input {
        func buffer(_ format: OSType) throws -> CVPixelBuffer {
            var created: CVPixelBuffer?
            CVPixelBufferCreate(
                nil, Self.width, Self.height, format,
                [
                    kCVPixelBufferIOSurfacePropertiesKey: [String: Any](),
                    kCVPixelBufferMetalCompatibilityKey: true,
                ] as CFDictionary, &created)
            return try #require(created)
        }
        let picture = try buffer(kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange)
        CVPixelBufferLockBaseAddress(picture, [])
        defer { CVPixelBufferUnlockBaseAddress(picture, []) }
        for plane in 0..<2 {
            let base = try #require(CVPixelBufferGetBaseAddressOfPlane(picture, plane))
                .assumingMemoryBound(to: UInt8.self)
            let row = CVPixelBufferGetBytesPerRowOfPlane(picture, plane)
            let step = plane + 1
            for y in 0..<Self.height / step {
                for x in 0..<Self.width / step {
                    // Brightness, blue and red: skin, white cloth, dark hair.
                    let color: (Int, UInt8, UInt8) =
                        switch Self.part(x * step, y * step) {
                        case .cheek, .eye, .wall: (160, 108, 150)
                        case .shirt: (215, 128, 128)
                        case .hair: (45, 124, 133)
                        }
                    if plane == 0 {
                        base[y * row + x] = UInt8(color.0 + ((x / 4 + y / 4) % 2 == 0 ? 6 : -6))
                    } else {
                        base[y * row + 2 * x] = color.1
                        base[y * row + 2 * x + 1] = color.2
                    }
                }
            }
        }
        let mask = try buffer(kCVPixelFormatType_OneComponent8)
        CVPixelBufferLockBaseAddress(mask, [])
        memset(
            try #require(CVPixelBufferGetBaseAddress(mask)), 255,
            CVPixelBufferGetBytesPerRow(mask) * Self.height)
        CVPixelBufferUnlockBaseAddress(mask, [])
        return LivePath.Input(picture: picture, mask: mask, faces: faces)
    }

    private static func share(_ box: CGRect) -> CGRect {
        CGRect(
            x: box.minX / CGFloat(width), y: box.minY / CGFloat(height),
            width: box.width / CGFloat(width), height: box.height / CGFloat(height))
    }
    private static let faces = [LiveFace(box: share(face), sharp: [share(eye)])]

    private func draw(skin: Float, faces: [LiveFace], _ size: LivePath.Size) async throws -> Picture {
        let context = CGContext(
            data: nil, width: 160, height: 90, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        let path = try LivePath(
            scene: context.makeImage()!, size: size, isForScreen: false)
        var look = LiveLook()
        (look.match, look.rim, look.shadow, look.skin) = (0, 0, 0, skin)
        _ = try await path.draw(input(faces: faces), look: look)
        return try await path.picture()
    }

    /// How much brightness jumps around a part's middle: the average distance from the average.
    private func roughness(_ picture: Picture, _ part: Part) -> Float {
        let middle = Self.middles[part]!
        let scale = picture.width / Self.width
        var row = [SIMD4<Float16>](repeating: .zero, count: 32 * scale)
        var all: [Float] = []
        for y in 0..<8 * scale {
            picture.texture.getBytes(
                &row, bytesPerRow: row.count * 8,
                from: MTLRegionMake2D(
                    (middle.x - 16) * scale, (middle.y - 4) * scale + y, row.count, 1),
                mipmapLevel: 0)
            all += row.map { Float($0.y) }
        }
        let mean = all.reduce(0, +) / Float(all.count)
        return all.map { abs($0 - mean) }.reduce(0, +) / Float(all.count) / mean
    }

    private static let mirror = LivePath.Size(shape: 16.0 / 9)
    private static let photo = LivePath.Size(shape: 16.0 / 9, width: 3840, height: 3024)

    @Test(arguments: [mirror, photo])
    func onlySkinGetsSmooth(size: LivePath.Size) async throws {
        let before = try await draw(skin: 0, faces: Self.faces, size)
        let after = try await draw(skin: 1, faces: Self.faces, size)
        for part in Part.allCases {
            let left = roughness(after, part) / roughness(before, part)
            print("skin: \(size.width) wide, \(part) keeps \(left) of its roughness")
            if part == .cheek { #expect(left < 0.35) } else { #expect(left > 0.95, "\(part)") }
        }
    }

    @Test func aPhotoIsAsSmoothAsTheMirror() async throws {
        let mirror = try await draw(skin: 1, faces: Self.faces, Self.mirror)
        let photo = try await draw(skin: 1, faces: Self.faces, Self.photo)
        #expect(abs(roughness(mirror, .cheek) - roughness(photo, .cheek)) < 0.02)
    }

    /// Off, or on with nobody's face found: every number is the one of before.
    @Test func offIsExactlyThePictureOfBefore() async throws {
        func bytes(_ picture: Picture) -> [UInt8] {
            var all = [UInt8](repeating: 0, count: picture.width * picture.height * 8)
            picture.texture.getBytes(
                &all, bytesPerRow: picture.width * 8,
                from: MTLRegionMake2D(0, 0, picture.width, picture.height), mipmapLevel: 0)
            return all
        }
        let plain = bytes(try await draw(skin: 0, faces: [], Self.mirror))
        #expect(bytes(try await draw(skin: 0, faces: Self.faces, Self.mirror)) == plain)
        #expect(bytes(try await draw(skin: 1, faces: [], Self.mirror)) == plain)
        #expect(bytes(try await draw(skin: 1, faces: Self.faces, Self.mirror)) != plain)
    }

    @Test func theLargestFacesComeFirst() {
        let faces = (1...10).map {
            LiveFace(box: CGRect(x: 0, y: 0, width: 0.01 * Double($0), height: 0.1))
        }
        let numbers = LiveFace.numbers(faces)
        #expect(numbers.count * 16 == LiveFace.bytes)
        #expect(abs(numbers[0].z - 0.05) < 1e-6)
        #expect(LiveFace.numbers([]).allSatisfy { $0 == .zero })
    }
}
