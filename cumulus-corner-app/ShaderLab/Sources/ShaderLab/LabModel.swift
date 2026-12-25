import BoothRender
import CoreGraphics
import Foundation
import ImageIO

/// What the window shows. A mistake in a file never removes the last good picture.
@Observable
final class LabModel {
    private(set) var effects: [EffectFiles] = []
    private(set) var names: [EffectFiles: String] = [:]
    private(set) var current: EffectFiles?
    private(set) var info: EffectInfo?
    private(set) var values: [Float] = []
    private(set) var original: CGImage?
    private(set) var shown: CGImage?
    private(set) var gpuMilliseconds: Double?
    private(set) var problem: String?
    /// Counts new pictures; tests and `--measure` wait for it.
    private(set) var pictureCount = 0

    @ObservationIgnored private let drafts: URL
    @ObservationIgnored private var engine: Engine?
    @ObservationIgnored private var source: Picture?
    @ObservationIgnored private var effect: Effect?
    @ObservationIgnored private var loadedText: [Data] = []
    @ObservationIgnored private var watcher: FolderWatcher?

    init(drafts: URL) {
        self.drafts = drafts
        do {
            engine = try Engine()
            try use(TestPicture.draw())
        } catch {
            problem = LabText.explain(error)
            return
        }
        filesChanged()
        watcher = FolderWatcher(drafts) { [weak self] in self?.filesChanged() }
    }

    func choose(_ files: EffectFiles?) {
        guard let files, files != current else { return }
        current = files
        effect = nil
        info = nil
        values = []
        loadedText = []
        reload()
    }

    /// Reads the list again and, when its text is different, the current effect.
    func filesChanged() {
        effects = EffectFiles.all(in: drafts)
        for files in effects {
            if let info = try? EffectInfo(json: Data(contentsOf: files.info)) {
                names[files] = info.name.vi
            }
        }
        if let current, effects.contains(current) {
            reload()
        } else if let first = effects.first {
            choose(first)
        }
    }

    func setValue(_ value: Float, at index: Int) {
        guard values.indices.contains(index) else { return }
        values[index] = value
        draw()
    }

    func resetSliders() {
        values = info?.defaults ?? []
        draw()
    }

    /// The file is only read, never copied.
    func openPhoto(_ file: URL) {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            // Turns the photo the way the camera was held.
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: 2400,
        ]
        guard let reader = CGImageSourceCreateWithURL(file as CFURL, nil),
            let image = CGImageSourceCreateThumbnailAtIndex(reader, 0, options as CFDictionary)
        else {
            problem = LabText.badPhoto
            return
        }
        show(image)
    }

    func showTestPicture() {
        show(TestPicture.draw())
    }

    func createEffect(named name: String) {
        do {
            let files = try Drafts.create(name, in: drafts)
            filesChanged()
            choose(files)
        } catch {
            problem = LabText.explain(error)
        }
    }

    private func show(_ image: CGImage) {
        do {
            try use(image)
            draw()
        } catch {
            problem = LabText.explain(error)
        }
    }

    private func use(_ image: CGImage) throws {
        source = try engine?.picture(image)
        original = image
    }

    private func reload() {
        guard let engine, let current else { return }
        do {
            let text = [try Data(contentsOf: current.shader), try Data(contentsOf: current.info)]
            guard text != loadedText else { return }
            loadedText = text
            let new = try engine.load(current)
            // Keep what the sliders say, unless the list of sliders is a different one.
            let old = Dictionary(
                uniqueKeysWithValues: zip(info?.sliders.map(\.id) ?? [], values))
            values = new.info.sliders.map { slider in
                min(max(old[slider.id] ?? slider.default, slider.min), slider.max)
            }
            effect = new
            info = new.info
            draw()
        } catch {
            problem = LabText.explain(error)
        }
    }

    private func draw() {
        guard let engine, let effect, let source else { return }
        do {
            let result = try engine.run(effect, on: source, values: values)
            shown = try result.picture.image()
            gpuMilliseconds = result.gpuMilliseconds
            problem = nil
            pictureCount += 1
        } catch {
            problem = LabText.explain(error)
        }
    }
}
