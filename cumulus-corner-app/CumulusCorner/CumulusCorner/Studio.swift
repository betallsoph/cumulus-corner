import BoothCamera
import BoothCore
import BoothFaces
import BoothLink
import BoothPoses
import BoothScenes
import BoothScreens
import BoothServer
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
    let pictures: BoothPictures
    /// The way to the shop server. `nil` while trying the app without one.
    let shop: ShopLink?
    /// Keeps the running visit on disk. `nil` in most tests.
    let keeper: VisitKeeper?
    /// The way to the iPad inside the booth. `nil` in tests.
    let panel: PanelHost?
    /// Why `booth.json` cannot be used, for staff.
    let settingsProblem: SettingsError?
    /// Words in its list of features this app does not know, for staff.
    let unknownFeatures: [String]
    /// For the camera menu.
    private(set) var cameras: [CameraInfo] = []
    /// The camera staff picked. `nil` lets the app choose.
    var cameraID: String? {
        didSet { UserDefaults.standard.set(cameraID, forKey: Self.cameraKey) }
    }

    @ObservationIgnored weak var mirror: MirrorNSView? {
        didSet { mirror?.showsScene = isSceneReady }
    }
    /// Missing on a Mac that cannot put scenes behind people.
    @ObservationIgnored let stage: SceneStage?
    @ObservationIgnored private var isSceneReady = false {
        didSet { mirror?.showsScene = isSceneReady }
    }
    @ObservationIgnored private(set) var folder: SessionFolder?
    @ObservationIgnored private var camera: (any CameraSource)?
    /// Large copies, for drawing the sheet. Photo 1 comes first.
    @ObservationIgnored private var photos: [CGImage] = []
    /// Made for the first sheet of a visit. The preview, the print and the last screen show it.
    @ObservationIgnored private var visitCode: String?
    @ObservationIgnored private var lastFrame = ContinuousClock.now
    /// The newest camera picture while somebody looks for poses.
    @ObservationIgnored private var frameToRead: CameraFrame?
    @ObservationIgnored private let poses: any PoseReader
    @ObservationIgnored private let reel = FilmReel()
    @ObservationIgnored private let fakeCamera: FakeCamera?
    @ObservationIgnored private let root: URL
    @ObservationIgnored private let log = Logger(
        subsystem: "com.theCumulusBrand.CumulusCorner", category: "studio")

    private static let cameraKey = "cameraID"

    init(
        flow: FlowModel, pictures: BoothPictures = BoothPictures(), usesFakeCamera: Bool,
        shop: ShopLink? = nil, keeper: VisitKeeper? = nil, panel: PanelHost? = nil,
        settingsProblem: SettingsError? = nil, unknownFeatures: [String] = [],
        scenes: SceneCatalog = SceneCatalog(), cast: CharacterCatalog = CharacterCatalog(),
        root: URL = SessionFolder.root
    ) {
        self.flow = flow
        self.pictures = pictures
        self.shop = shop
        self.keeper = keeper
        self.panel = panel
        self.settingsProblem = settingsProblem
        self.unknownFeatures = unknownFeatures
        self.root = root
        fakeCamera = usesFakeCamera ? FakeCamera() : nil
        poses = usesFakeCamera ? FakePoses() : PoseFinder()
        stage = SceneStage(
            catalog: scenes, cast: cast, reel: reel, usesFakePeople: usesFakeCamera)
        cameraID = UserDefaults.standard.string(forKey: Self.cameraKey)
        refreshCameras()
    }

    func refreshCameras() {
        if fakeCamera == nil { cameras = RealCamera.cameras() }
    }

    /// The next customer never sees the photos of the last one.
    func clear() {
        reel.stop()
        folder = nil
        photos = []
        visitCode = nil
        pictures.photos = []
        pictures.sheet = nil
        pictures.downloadCode = nil
        stage?.clear()
        shop?.sender.closeVisit()
    }

    // MARK: Visits that go on

    /// The question after a restart is answered, or nobody was there to answer it, or customers are
    /// back from the counter. The photos come back from disk before the flow goes on.
    func reopenVisit() async {
        guard let visit = flow.interrupted, visit.answer != nil else { return }
        let away = visit.ticket.flatMap { shop?.awayFolder(of: $0) }
        let found = away ?? keeper?.interruptedFolder
        let opened = await Self.photos(in: found)
        guard !Task.isCancelled, flow.interrupted?.answer != nil else { return }
        try? found?.setAside(photosAfter: opened.count)
        folder = found
        visitCode = found?.visitCode
        photos = opened.map { $0.large }
        pictures.photos = opened.map { $0.small }
        log.notice("a visit is open again, with \(opened.count) photos")
        flow.reopen(photoCount: opened.count)
        // Without a photo there may be nothing to go on with.
        if flow.isFirst { clear() } else { shop?.reopenOrders(in: folder) }
        if let away {
            // Once the running visit is on disk nobody has to look for this one any more.
            await keeper?.keep { folder }
            away.endAway()
        }
    }

    /// In the order they were taken, up to the first one that does not open.
    private static func photos(
        in folder: SessionFolder?
    ) async -> [(large: CGImage, small: CGImage)] {
        var opened: [(large: CGImage, small: CGImage)] = []
        for name in (try? folder?.photos()) ?? [] {
            guard SessionFolder.number(ofPhoto: name) == opened.count + 1,
                let copies = await copies(of: { try folder?.read(name) })
            else { break }
            opened.append(copies)
        }
        return opened
    }

    /// Runs until the surrounding task is cancelled.
    func finishAwayVisits() async {
        while !Task.isCancelled {
            await finishAwayVisits(at: .now)
            try? await Task.sleep(for: .seconds(30))
        }
    }

    /// Customers who never came back still get the sheet they paid for. Others may be in the booth by
    /// now, so nothing of it is on a screen.
    func finishAwayVisits(at time: Date) async {
        guard let shop else { return }
        for (folder, visit) in shop.overdueVisits(at: time) {
            let photos = await Self.photos(in: folder)
            // A flow of its own knows all the rules, and nobody sees it.
            let alone = FlowModel(
                journey: flow.journey, booth: flow.booth, mode: flow.mode, layouts: flow.layouts,
                features: flow.features)
            guard let visit, !folder.hasPackagePrint, alone.ask(about: visit, photoCount: photos.count)
            else {
                folder.endAway()
                continue
            }
            alone.answer(.finish)
            alone.reopen(photoCount: photos.count)
            guard let ticket = alone.ticket, let layout = alone.layout else {
                folder.endAway()
                continue
            }
            let code = VisitCode.make()
            do {
                let picked = alone.choices.select.numbers.map { photos[$0 - 1].large }
                try await Self.saveSheet(
                    layout, picked, link: shop.settings.downloadLink(for: code), in: folder)
                // They may have come back at the last moment.
                guard folder.away != nil else { continue }
                try shop.send(folder, of: ticket, code: code, isOver: true)
                folder.endAway()
                log.notice("a visit nobody came back to is at the printer")
            } catch {
                log.error("no print: \(String(describing: error), privacy: .public)")
            }
        }
    }

    // MARK: Time

    /// How long the clock of the steps takes for one second. Shorter only to try the app.
    static let second: Duration = {
        let speed = UserDefaults.standard.double(forKey: "clockSpeed")
        return speed > 0 ? .seconds(1 / speed) : .seconds(1)
    }()

    /// Runs until the surrounding task is cancelled.
    func runClock() async {
        while true {
            try? await Task.sleep(for: Self.second)
            guard !Task.isCancelled else { return }
            flow.tick()
            keeper?.finishWhenTooLate()
        }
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
            stage?.show(frame)
            if flow.wantsPose { frameToRead = frame }
            // With a scene the mirror gives the pictures, so nobody sees the room behind it.
            if mirrorNeed == nil, let keep = reel.next() {
                keep { try FastFilm.image(of: frame.pixelBuffer) }
            }
        }
    }

    /// Once, when the app starts. Without it the mirror could stand still for seconds in front of
    /// the first customers.
    func prepareModels() async {
        guard fakeCamera == nil else { return }
        do {
            // Smooth skin, and a character's arm that stays off faces.
            if stage != nil && (flow.has(.smoothSkin) || flow.has(.character)) {
                try await FaceFinder().prepare()
            }
            if flow.has(.poseGame) { try await PoseFinder().prepare() }
        } catch {
            log.error("models are not ready: \(String(describing: error), privacy: .public)")
        }
    }

    // MARK: Poses

    /// Runs until the surrounding task is cancelled. The mirror finds its people with the same
    /// part of the Mac, so this looks only a few times a second.
    func watchPose() async {
        defer { frameToRead = nil }
        while !Task.isCancelled && flow.wantsPose {
            if let frame = frameToRead {
                frameToRead = nil
                do {
                    let bodies = try await Self.bodies(in: frame, poses)
                    guard !Task.isCancelled else { return }
                    flow.saw(bodies)
                } catch {
                    // Nobody loses anything: the countdown ends with a photo in any case.
                    log.error("no poses: \(String(describing: error), privacy: .public)")
                }
            }
            try? await Task.sleep(for: .milliseconds(200))
        }
    }

    @concurrent nonisolated private static func bodies(
        in frame: CameraFrame, _ reader: any PoseReader
    ) async throws -> [Body] {
        try await reader.bodies(in: frame.pixelBuffer)
    }

    // MARK: Fast film

    /// Changes whenever the camera pictures begin or end to be kept for the film.
    var isFilming: Bool { flow.step == .shoot && flow.has(.video) }

    func film() {
        guard isFilming, let shape = flow.layout?.photoShape else { return reel.stop() }
        do {
            let folder = try folder ?? SessionFolder.create(in: root)
            self.folder = folder
            reel.start(in: folder, shape: shape)
        } catch {
            log.error("no film: \(String(describing: error), privacy: .public)")
        }
    }

    /// Without a shop nobody asks for the files to download. They are made anyway, so whoever
    /// tries the app can look at them in the folder of the photos.
    func keepCopiesOfATry() {
        guard flow.isLast, shop == nil, let folder else { return }
        Task(priority: .utility) {
            do {
                _ = try await DigitalFiles.make(in: folder, withGIF: true, withFilm: true)
            } catch {
                log.error("no copies: \(String(describing: error), privacy: .public)")
            }
        }
    }

    // MARK: Scenes

    func loadScenes() async {
        guard let tiles = await stage?.tiles() else { return }
        pictures.scenes = Dictionary(uniqueKeysWithValues: tiles.map { ($0.scene.id, $0.picture) })
        flow.scenes = tiles.map(\.scene)
        guard flow.has(.character), let cast = await stage?.characters() else { return }
        pictures.characters = Dictionary(
            uniqueKeysWithValues: cast.map { ($0.character.id, $0.picture) })
        flow.characters = cast.map(\.character)
    }

    /// What is around the customers now. `nil` when the camera's own picture is the right one.
    private var setting: SceneStage.Setting? {
        guard let shape = flow.layout?.photoShape else { return nil }
        let setting = SceneStage.Setting(
            sceneID: flow.scene?.id, characterID: flow.character?.id,
            smoothsSkin: flow.smoothsSkin, shape: shape)
        return setting.isPlain ? nil : setting
    }

    /// Changes whenever the mirror has to show something else around the customers, or nothing.
    var mirrorNeed: SceneStage.Setting? { flow.step.showsMirror ? setting : nil }

    /// Runs until the surrounding task is cancelled. Should it break, the customers see the
    /// booth's own backdrop until it works again.
    func runScene() async {
        // From one scene to the next the old picture stays until the new one is there.
        guard let need = mirrorNeed, let stage else { return isSceneReady = false }
        while !Task.isCancelled {
            do {
                try await stage.run(need) { self.isSceneReady = self.mirrorNeed != nil }
            } catch {
                guard !Task.isCancelled else { return }
                log.error("no scene in the mirror: \(String(describing: error), privacy: .public)")
            }
            guard !Task.isCancelled else { return }
            isSceneReady = false
            try? await Task.sleep(for: .seconds(2))
        }
    }

    /// The photo in front of the chosen scene, as a JPEG. `nil` without a scene, or when it did
    /// not work: a photo with the booth's own backdrop is better than none.
    private func withScene(_ file: Data) async -> Data? {
        guard let setting, let stage else { return nil }
        let start = ContinuousClock.now
        do {
            let photo = await Task.detached(priority: .userInitiated) {
                PhotoReader.read(file, longestSide: 4096)
            }.value
            guard let photo else { throw CameraError.photoFailed }
            let finished = try await stage.photo(photo, in: setting)
            let copy = try await Task.detached(priority: .userInitiated) {
                try DigitalPhoto.jpeg(finished, quality: 0.95)
            }.value
            let time = (ContinuousClock.now - start) / .milliseconds(1)
            log.notice("scene behind the photo: \(Int(time)) ms")
            return copy
        } catch {
            log.error("no scene in the photo: \(String(describing: error), privacy: .public)")
            return nil
        }
    }

    // MARK: Photos

    /// Counts down, takes one photo and keeps it. Does nothing when the customer left meanwhile.
    func shoot() async {
        guard let shot = flow.currentShot else { return }
        var isStillWanted: Bool { !Task.isCancelled && flow.currentShot == shot }
        while case .counting = flow.choices.shoot.phase {
            try? await Task.sleep(for: .seconds(1))
            guard isStillWanted else { return }
            // Nobody poses for a camera that is away, so the countdown waits for it.
            if !pictures.hasCameraProblem { flow.choices.shoot.tick() }
        }
        guard flow.choices.shoot.phase == .taking else { return }
        var isTaken = false
        do {
            guard let camera else { throw CameraError.photoFailed }
            let file = try await camera.takePhoto()
            let sceneFile = await withScene(file)
            let copies = await Self.copies(of: { sceneFile ?? file })
            guard isStillWanted else { return }
            guard let copies else { throw CameraError.photoFailed }
            let folder = try folder ?? SessionFolder.create(in: root)
            self.folder = folder
            try folder.savePhoto(file, number: photos.count + 1)
            if let sceneFile { try folder.saveScenePhoto(sceneFile, number: photos.count + 1) }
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
        guard isStillWanted else { return }
        flow.finishPhoto(taken: isTaken)
    }

    /// Opened away from the main thread, so the mirror keeps moving.
    private static func copies(
        of file: @escaping @Sendable () throws -> Data?
    ) async -> (large: CGImage, small: CGImage)? {
        await Task.detached(priority: .userInitiated) {
            () -> (large: CGImage, small: CGImage)? in
            guard let file = try? file(),
                let large = PhotoReader.read(file, longestSide: 2400),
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
        let picked = pickedPhotos
        let isFull = picked.count == layout.photoCount
        let link = downloadLink
        do {
            let (sheet, file) = try await Task.detached(priority: .userInitiated) {
                () throws -> (CGImage, Data?) in
                let sheet = try SheetComposer.compose(
                    layout, photos: picked, code: try link.map { try QRCode($0) })
                return (sheet, try isFull ? SheetComposer.png(sheet) : nil)
            }.value
            guard !Task.isCancelled else { return }
            pictures.sheet = sheet
            if let file, !flow.choices.select.isConfirmed { try folder?.saveSheet(file) }
        } catch {
            log.error("no sheet: \(String(describing: error), privacy: .public)")
        }
    }

    private var pickedPhotos: [CGImage] {
        flow.choices.select.numbers.filter { photos.indices.contains($0 - 1) }
            .map { photos[$0 - 1] }
    }

    private func codeOfThisVisit() -> String {
        let code = visitCode ?? VisitCode.make()
        visitCode = code
        return code
    }

    /// What the QR code says. `nil` without a ticket, or when the shop has no download page.
    private var downloadLink: String? {
        guard let shop, flow.ticket != nil else { return nil }
        return shop.settings.downloadLink(for: codeOfThisVisit())
    }

    /// As the customers see it, and standing up for the printer.
    private static func saveSheet(
        _ layout: SheetLayout, _ photos: [CGImage], link: String?, in folder: SessionFolder
    ) async throws {
        try await Task.detached(priority: .userInitiated) {
            let sheet = try SheetComposer.compose(
                layout, photos: photos, code: try link.map { try QRCode($0) })
            try folder.saveSheet(SheetComposer.png(sheet))
            if sheet.width > sheet.height {
                try folder.savePrinterSheet(SheetComposer.png(SheetComposer.forPrinter(sheet)))
            }
        }.value
    }

    /// The customers are done choosing. The sheet is drawn once more from exactly that choice,
    /// kept on disk and handed over, while they move on. After a restart it may have been handed
    /// over already, and a visit prints its package only once.
    func printSheet() {
        guard flow.choices.select.isConfirmed, let shop, let ticket = flow.ticket, let folder,
            let layout = flow.layout
        else { return }
        let picked = pickedPhotos
        let code = codeOfThisVisit()
        let link = downloadLink
        guard !folder.hasPackagePrint else {
            pictures.downloadCode = link.flatMap { try? QRCode($0).picture() }
            return
        }
        Task {
            do {
                try await Self.saveSheet(layout, picked, link: link, in: folder)
                try shop.send(folder, of: ticket, code: code)
                guard flow.ticket == ticket else { return }
                pictures.downloadCode = link.flatMap { try? QRCode($0).picture() }
            } catch {
                log.error("no print: \(String(describing: error), privacy: .public)")
                if flow.ticket == ticket { flow.sheetFailed() }
            }
        }
    }
}

extension Studio {
    /// Tests never touch the real camera or the shop. `-fakeCamera YES` and `-tryOut YES` do the
    /// same by hand.
    static func forThisLaunch() -> Studio {
        let isTesting = ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] != nil
        let options = UserDefaults.standard
        let countdown =
            options.object(forKey: "countdown") == nil
            ? Shooting.countdownSeconds : options.integer(forKey: "countdown")
        // The frames are part of the app, so a broken one is a mistake to fix before shipping.
        let layouts = (try? SheetLayouts.all()) ?? []

        var settings: BoothSettings?
        var problem: SettingsError?
        if !isTesting && !options.bool(forKey: "tryOut") {
            do {
                settings = try BoothSettings.read()
            } catch {
                problem = error as? SettingsError ?? .unreadable
            }
        }
        // `-shots 4` keeps a try-out short. A frame with empty places would only get in the way.
        let places = layouts.map(\.photoCount).max() ?? 1
        let shots =
            options.object(forKey: "shots") == nil
            ? Shooting.samplePoses : max(options.integer(forKey: "shots"), places)
        let mode: BoothMode =
            problem != nil ? .brokenSettings : settings == nil ? .tryOut : .shop
        let flow = FlowModel(
            booth: settings?.booth ?? BoothIdentity(number: 1), mode: mode, layouts: layouts,
            features: settings?.features ?? Feature.standard, countdownSeconds: countdown,
            posesWithoutTicket: shots)
        let pictures = BoothPictures()
        let shop = settings.map {
            ShopLink(flow: flow, settings: $0, servers: Servers(GatewayClient($0)))
        }
        if let shop { Task { await shop.sender.run() } }
        if options.bool(forKey: "forgetVisit") { VisitStore.remove() }
        return Studio(
            flow: flow, pictures: pictures,
            usesFakeCamera: isTesting || options.bool(forKey: "fakeCamera"), shop: shop,
            keeper: isTesting ? nil : VisitKeeper(flow: flow),
            panel: isTesting ? nil : PanelHost(flow: flow) { PanelPictures(pictures) },
            settingsProblem: problem,
            unknownFeatures: settings?.unknownFeatures ?? [])
    }
}
