import AVFoundation
import CoreGraphics
import CoreMedia
import Foundation
import Testing
@testable import BoothSheets

struct FastFilmTests {
    private let folder = FileManager.default.temporaryDirectory.appending(
        path: "Film-\(UUID())", directoryHint: .isDirectory)

    /// Red on the left, blue on the right.
    private func halves(_ width: Int, _ height: Int) throws -> CGImage {
        let context = try #require(
            CGContext(
                data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        for (index, color) in [(1.0, 0.0), (0.0, 1.0)].enumerated() {
            context.setFillColor(CGColor(srgbRed: color.0, green: 0, blue: color.1, alpha: 1))
            context.fill(CGRect(x: index * width / 2, y: 0, width: width / 2, height: height))
        }
        return try #require(context.makeImage())
    }

    /// Red and blue at a place from 0 to 1 across.
    private func color(_ image: CGImage, _ x: Double) throws -> (red: Int, blue: Int) {
        let context = try #require(
            CGContext(
                data: nil, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
        let size = CGSize(width: image.width, height: image.height)
        context.draw(
            image,
            in: CGRect(x: -x * size.width, y: -size.height / 2, width: size.width, height: size.height))
        let bytes = try #require(context.data).assumingMemoryBound(to: UInt8.self)
        return (Int(bytes[0]), Int(bytes[2]))
    }

    @Test func aPictureHasTheShapeOfThePhotos() throws {
        for (shape, size) in [(1.5, (1280, 852)), (1.0, (1280, 1280)), (0.5, (640, 1280))] {
            let file = try FastFilm.picture(try halves(1920, 1080), shape: shape)
            let picture = try #require(PhotoReader.read(file, longestSide: 4000))
            #expect(picture.width == size.0 && picture.height == size.1, "\(shape)")
            #expect(try color(picture, 0.25).red > 230 && color(picture, 0.75).blue > 230)
        }
    }

    @Test func everyPictureIsInTheFilm() async throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let picture = try FastFilm.picture(try halves(1280, 720), shape: 1.5)
        var places: [URL] = []
        for number in 1...45 {
            let place = folder.appending(path: "\(number).jpg")
            // One that was cut off when the Mac went down.
            try (number == 20 ? Data([0xFF, 0xD8]) : picture).write(to: place)
            places.append(place)
        }
        let file = folder.appending(path: "film.mp4")
        try await FastFilm.mp4(of: places, to: file)

        let film = AVURLAsset(url: file)
        let track = try #require(try await film.loadTracks(withMediaType: .video).first)
        #expect(try await track.load(.naturalSize) == CGSize(width: 1280, height: 852))
        #expect(abs(try await film.load(.duration).seconds - 44.0 / 30) < 0.02)
        let codec = try await track.load(.formatDescriptions).first?.mediaSubType
        #expect(codec == .h264)

        let reader = AVAssetImageGenerator(asset: film)
        let shown = try await reader.image(at: CMTime(value: 1, timescale: 1)).image
        #expect(try color(shown, 0.25).red > 200 && color(shown, 0.25).blue < 60)
        #expect(try color(shown, 0.75).blue > 200 && color(shown, 0.75).red < 60)
    }

    /// Skin and grey must not come out brighter than in the photos.
    @Test func theFilmKeepsTheColors() async throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        for (red, blue) in [(64, 64), (128, 128), (217, 133)] {
            let context = try #require(
                CGContext(
                    data: nil, width: 1280, height: 720, bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!,
                    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue))
            context.setFillColor(
                CGColor(
                    srgbRed: Double(red) / 255, green: Double(red + blue) / 510,
                    blue: Double(blue) / 255, alpha: 1))
            context.fill(CGRect(x: 0, y: 0, width: 1280, height: 720))
            let place = folder.appending(path: "\(red).jpg")
            try FastFilm.picture(try #require(context.makeImage()), shape: 1.5).write(to: place)
            let file = folder.appending(path: "\(red).mp4")
            try await FastFilm.mp4(of: Array(repeating: place, count: 30), to: file)

            let reader = AVAssetImageGenerator(asset: AVURLAsset(url: file))
            let shown = try color(
                try await reader.image(at: CMTime(value: 1, timescale: 2)).image, 0.5)
            #expect(abs(shown.red - red) <= 6 && abs(shown.blue - blue) <= 6, "\(red): \(shown)")
        }
    }

    @Test func withoutAPictureThereIsNoFilm() async {
        let file = folder.appending(path: "film.mp4")
        await #expect(throws: SheetError.self) { try await FastFilm.mp4(of: [], to: file) }
    }
}
