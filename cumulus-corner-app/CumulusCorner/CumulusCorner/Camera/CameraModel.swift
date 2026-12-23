import CoreVideo
import Foundation
import Observation
import os

/// Runs the camera and hands each picture to the mirror.
@Observable
final class CameraModel {
    enum Status: Equatable {
        case starting
        case running
        case problem(CameraError?)
    }

    private(set) var status = Status.starting
    private(set) var formats: [CameraFormat] = []
    private(set) var activeFormat: CameraFormat?
    /// Measured on the pictures themselves, in case the camera delivers something else.
    private(set) var pictureSize: String?
    private(set) var framesPerSecond: Double?

    @ObservationIgnored weak var mirror: MirrorNSView?
    @ObservationIgnored private let source: any CameraSource
    @ObservationIgnored private let log = Logger(
        subsystem: "com.theCumulusBrand.CumulusCorner", category: "camera")

    init(source: any CameraSource) {
        self.source = source
    }

    /// Runs until the surrounding task is cancelled or the camera stops.
    func run() async {
        status = .starting
        do {
            formats = try source.formats()
            for format in formats { log.notice("format \(format.description, privacy: .public)") }
            let feed = try await source.start()
            activeFormat = feed.format
            log.notice("using \(feed.format.description, privacy: .public)")
            log.notice("center stage active: \(feed.centerStageActive)")
            await show(feed.frames)
        } catch {
            log.error("camera did not start: \(String(describing: error), privacy: .public)")
            status = .problem(error as? CameraError)
        }
        await source.stop()
    }

    private func show(_ frames: AsyncStream<CameraFrame>) async {
        var meter = FrameRateMeter()
        var lastReport: Double?
        for await frame in frames {
            if status != .running {
                status = .running
                let width = CVPixelBufferGetWidth(frame.pixelBuffer)
                let height = CVPixelBufferGetHeight(frame.pixelBuffer)
                pictureSize = "\(width)x\(height)"
                log.notice("pictures are \(width)x\(height)")
            }
            mirror?.show(frame.pixelBuffer)
            meter.add(frame.time)
            if let last = lastReport, frame.time - last < 1 { continue }
            lastReport = frame.time
            framesPerSecond = meter.framesPerSecond
            if let rate = framesPerSecond {
                log.notice("fps \(rate, format: .fixed(precision: 2), privacy: .public)")
            }
        }
    }
}

extension CameraModel {
    /// Tests and previews never touch the real camera; `-fakeCamera YES` does the same by hand.
    static func forThisLaunch() -> CameraModel {
        let isTesting = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
        let wantsFake = UserDefaults.standard.bool(forKey: "fakeCamera")
        return CameraModel(source: isTesting || wantsFake ? FakeCamera() : RealCamera())
    }
}
