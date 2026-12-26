import BoothMatte
import CoreVideo
import Metal
import Testing

struct MatteTests {
    /// Vision's fast level answers with random numbers on GitHub's virtual Mac, for any picture.
    /// The booth uses the other two.
    private static let levels = VisionMatte.Level.allCases.filter { level in
        level != .fast || MTLCreateSystemDefaultDevice()?.supportsFamily(.metal4) == true
    }

    /// A flat camera picture.
    private func picture(gray: Int32 = 128, width: Int = 640, height: Int = 360) throws
        -> CVPixelBuffer
    {
        var created: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, width, height, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            [kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary, &created)
        let buffer = try #require(created)
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        for plane in 0..<2 {
            memset(
                CVPixelBufferGetBaseAddressOfPlane(buffer, plane), plane == 0 ? gray : 128,
                CVPixelBufferGetBytesPerRowOfPlane(buffer, plane)
                    * CVPixelBufferGetHeightOfPlane(buffer, plane))
        }
        return buffer
    }

    private func numbers(_ mask: MatteMask) throws -> [UInt8] {
        let buffer = mask.pixelBuffer
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        let base = try #require(CVPixelBufferGetBaseAddress(buffer))
        let width = CVPixelBufferGetWidth(buffer)
        return (0..<CVPixelBufferGetHeight(buffer)).flatMap { y in
            UnsafeRawBufferPointer(
                start: base + y * CVPixelBufferGetBytesPerRow(buffer), count: width)
        }
    }

    private func brightest(_ mask: MatteMask) throws -> UInt8 {
        try numbers(mask).max() ?? 0
    }

    @Test(arguments: levels)
    func anEmptyPictureHasNobodyInIt(level: VisionMatte.Level) async throws {
        let mask = try await VisionMatte(level).mask(of: picture())
        #expect(
            CVPixelBufferGetPixelFormatType(mask.pixelBuffer) == kCVPixelFormatType_OneComponent8)
        #expect(try brightest(mask) < 128)
    }

    /// The mirror draws one mask while the next one is already being made.
    @Test(arguments: [VisionMatte.Level.balanced, .accurate])
    func aMaskStaysAsItWasWhenOthersFollow(level: VisionMatte.Level) async throws {
        let matte = VisionMatte(level)
        let first = try await matte.mask(of: picture())
        let before = try numbers(first)
        for gray in [40, 90, 200, 235] as [Int32] {
            _ = try await matte.mask(of: picture(gray: gray))
        }
        #expect(try numbers(first) == before)
    }

    @Test func theFakeOneSeesTheLeftHalf() async throws {
        #expect(try brightest(try await FakeMatte().mask(of: picture())) == 255)
    }
}
