import BoothMatte
import CoreVideo
import Testing

struct MatteTests {
    /// A flat gray camera picture.
    private func picture(width: Int = 640, height: Int = 360) throws -> CVPixelBuffer {
        var created: CVPixelBuffer?
        CVPixelBufferCreate(
            nil, width, height, kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            [kCVPixelBufferIOSurfacePropertiesKey: [String: Any]()] as CFDictionary, &created)
        let buffer = try #require(created)
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        for plane in 0..<2 {
            memset(
                CVPixelBufferGetBaseAddressOfPlane(buffer, plane), 128,
                CVPixelBufferGetBytesPerRowOfPlane(buffer, plane)
                    * CVPixelBufferGetHeightOfPlane(buffer, plane))
        }
        return buffer
    }

    private func brightest(_ mask: MatteMask) throws -> UInt8 {
        let buffer = mask.pixelBuffer
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        let base = try #require(CVPixelBufferGetBaseAddress(buffer))
        let width = CVPixelBufferGetWidth(buffer)
        return (0..<CVPixelBufferGetHeight(buffer)).reduce(0) { best, y in
            let row = UnsafeRawBufferPointer(
                start: base + y * CVPixelBufferGetBytesPerRow(buffer), count: width)
            return max(best, row.max() ?? 0)
        }
    }

    @Test(arguments: VisionMatte.Level.allCases)
    func anEmptyPictureHasNobodyInIt(level: VisionMatte.Level) async throws {
        let mask = try await VisionMatte(level).mask(of: picture())
        #expect(
            CVPixelBufferGetPixelFormatType(mask.pixelBuffer) == kCVPixelFormatType_OneComponent8)
        #expect(try brightest(mask) < 128)
    }

    /// The mirror draws one mask while the next one is already being made.
    @Test func aMaskStaysAsItWasWhenOthersFollow() async throws {
        let matte = VisionMatte(.fast)
        let masks = try await [
            matte.mask(of: picture()), matte.mask(of: picture()), matte.mask(of: picture()),
        ]
        for mask in masks { #expect(try brightest(mask) < 128) }
        #expect(Set(masks.map { ObjectIdentifier($0.pixelBuffer) }).count == 3)
    }

    @Test func theFakeOneSeesTheLeftHalf() async throws {
        #expect(try brightest(try await FakeMatte().mask(of: picture())) == 255)
    }
}
