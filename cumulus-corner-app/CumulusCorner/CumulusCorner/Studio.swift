import BoothCamera
import BoothCore
import BoothScreens
import BoothSheets
import BoothStore
import CoreGraphics
import Foundation
import Observation
import os

/// Connects the flow to the camera, the sheet and the files. What a press means is decided in
/// `BoothCore`; this only carries it out.
@Observable
final class Studio {
    let flow: FlowModel
    let pictures = BoothPictures()
    /// For the camera menu.
    private(set) var cameras: [CameraInfo] = []
    /// The camera staff picked. `nil` lets the app choose.
    var cameraID: String? {
        didSet { UserDefaults.standard.set(cameraID, forKey: Self.cameraKey) }
    }

    @ObservationIgnored weak var mirror: MirrorNSView?
    @ObservationIgnored private(set) var folder: SessionFolder?
    @ObservationIgnored private var camera: (any CameraSource)?
    /// Large copies, for drawing the sheet. Photo 1 comes first.
    @ObservationIgnored private var photos: [CGImage] = []
    @ObservationIgnored private var lastFrame = ContinuousClock.now
    @ObservationIgnored private let fakeCamera: FakeCamera?
    @ObservationIgnored private let root: URL
    @ObservationIgnored private let log = Logger(
        subsystem: "com.theCumulusBrand.CumulusCorner", category: "studio")

    private static let cameraKey = "cameraID"

    init(flow: FlowModel, usesFakeCamera: Bool, root: URL = SessionFolder.root) {
        self.flow = flow
        self.root = root
        fakeCamera = usesFakeCamera ? FakeCamera() : nil
        cameraID = UserDefaults.standard.string(forKey: Self.cameraKey)
        refreshCameras()
    }

    func refreshCameras() {
        if fakeCamera == nil { cameras = RealCamera.cameras() }
    }

    /// The next customer never sees the photos of the last one.
    func clear() {
        folder = nil
        photos = []
        pictures.photos = []
        pictures.sheet = nil
    }

    // MARK: Camera

    /// Changes whenever the camera has to start, stop or be another one.
    var cameraNeed: String? { flow.step.needsCamera ? cameraID ?? "any" : nil }

    /// Runs until the surrounding task is cancelled. A camera that breaks off, such as an iPhone
    /// that was unplugged, is looked for again every two seconds.
    func runCamera() async {
        while !Task.isCancelled {
            let camera = nextCamera()
            self.camera = camera
            do {
                let feed = try await camera.start()
                log.notice("camera started: \(feed.format.description, privacy: .public)")
                await show(feed, from: camera)
            } catch {
                log.error("camera did not start: \(String(describing: error), privacy: .public)")
            }
            if self.camera === camera { self.camera = nil }
            await camera.stop()
            guard !Task.isCancelled else { return }
            pictures.hasCameraProblem = true
            try? await Task.sleep(for: .seconds(2))
        }
    }

    private func nextCamera() -> any CameraSource {
        if let fakeCamera { return fakeCamera }
        refreshCameras()
        return RealCamera(id: CameraInfo.pick(from: cameras, wanted: cameraID)?.id)
    }

    private func show(_ feed: CameraFeed, from camera: any CameraSource) async {
        lastFrame = .now
        // An unplugged camera does not always say so; it just sends no more pictures.
        let watch = Task {
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(1))
                if lastFrame.duration(to: .now) > .seconds(3) { return await camera.stop() }
            }
        }
        defer { watch.cancel() }
        for await frame in feed.frames {
            lastFrame = .now
            if pictures.hasCameraProblem { pictures.hasCameraProblem = false }
            mirror?.show(frame.pixelBuffer)
        }
    }

    // MARK: Photos

    /// Counts down, takes one photo and keeps it. Does nothing when the customer left meanwhile.
    func shoot() async {
        while case .counting = flow.choices.shoot.phase {
            try? await Task.sleep(for: .seconds(1))
            guard !Task.isCancelled else { return }
            flow.choices.shoot.tick()
        }
        guard flow.choices.shoot.phase == .taking else { return }
        var isTaken = false
        do {
            guard let camera else { throw CameraError.photoFailed }
            let file = try await camera.takePhoto()
            let copies = await Self.copies(of: file)
            guard !Task.isCancelled else { return }
            guard let copies else { throw CameraError.photoFailed }
            let folder = try folder ?? SessionFolder.create(in: root)
            self.folder = folder
            try folder.savePhoto(file, number: photos.count + 1)
            photos.append(copies.large)
            pictures.photos.append(copies.small)
            let size = PhotoReader.size(of: file) ?? .zero
            log.notice(
                "photo \(self.photos.count): \(Int(size.width)) x \(Int(size.height)), \(file.count) bytes"
            )
            isTaken = true
        } catch {
            log.error("no photo: \(String(describing: error), privacy: .public)")
        }
        guard !Task.isCancelled else { return }
        flow.choices.shoot.finish(photoTaken: isTaken)
    }

    /// Opened away from the main thread, so the mirror keeps moving.
    private static func copies(of file: Data) async -> (large: CGImage, small: CGImage)? {
        await Task.detached(priority: .userInitiated) {
            () -> (large: CGImage, small: CGImage)? in
            guard let large = PhotoReader.read(file, longestSide: 2400),
                let small = PhotoReader.read(file, longestSide: 480)
            else { return nil }
            return (large, small)
        }.value
    }

    // MARK: Sheet

    /// Changes whenever the sheet looks different.
    var sheetNeed: [String] {
        [flow.layout?.id ?? "", "\(flow.step == .select)"]
            + flow.choices.select.numbers.map(String.init)
    }

    /// Draws the sheet the customers are filling. A full one is also saved, ready to print.
    func drawSheet() async {
        guard flow.step == .select, let layout = flow.layout else { return }
        let picked = flow.choices.select.numbers.filter { photos.indices.contains($0 - 1) }
            .map { photos[$0 - 1] }
        let isFull = picked.count == layout.photoCount
        do {
            let (sheet, file) = try await Task.detached(priority: .userInitiated) {
                () throws -> (CGImage, Data?) in
                let sheet = try SheetComposer.compose(layout, photos: picked)
                return (sheet, try isFull ? SheetComposer.png(sheet) : nil)
            }.value
            guard !Task.isCancelled else { return }
            pictures.sheet = sheet
            if let file { try folder?.saveSheet(file) }
        } catch {
            log.error("no sheet: \(String(describing: error), privacy: .public)")
        }
    }
}

extension Studio {
    /// Tests never touch the real camera; `-fakeCamera YES` does the same by hand.
    static func forThisLaunch() -> Studio {
        let isTesting = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
        let settings = UserDefaults.standard
        let countdown =
            settings.object(forKey: "countdown") == nil
            ? Shooting.countdownSeconds : settings.integer(forKey: "countdown")
        // The frames are part of the app, so a broken one is a mistake to fix before shipping.
        let layouts = (try? SheetLayouts.all()) ?? []
        return Studio(
            flow: FlowModel(layouts: layouts, countdownSeconds: countdown),
            usesFakeCamera: isTesting || settings.bool(forKey: "fakeCamera"))
    }
}
