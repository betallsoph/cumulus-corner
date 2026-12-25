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
    /// What is wrong with the current effect's files. It stays until they load.
    private(set) var fileProblem: String?
    /// What went wrong with a photo, a new effect or the GPU. The next picture clears it.
    private(set) var otherProblem: String?
    /// Counts new pictures; tests and `--measure` wait for it.
    private(set) var pictureCount = 0

    @ObservationIgnored private let drafts: URL
    @ObservationIgnored private var engine: Engine?
    @ObservationIgnored private var source: Picture?
    @ObservationIgnored private var effect: Effect?
    @ObservationIgnored private var loadedText: [Data] = []
    /// Where the sliders of every effect were left, by slider id, until the app quits.
    @ObservationIgnored private var remembered: [EffectFiles: [String: Float]] = [:]
    @ObservationIgnored private var watcher: FolderWatcher?

    init(drafts: URL) {
        self.drafts = drafts
        do {
            engine = try Engine()
            try use(TestPicture.draw())
        } catch {
            otherProblem = LabText.explain(error)
            return
        }
        filesChanged()
        watcher = FolderWatcher(drafts) { [weak self] in self?.filesChanged() }
    }

    var problem: String? {
        let all = [fileProblem, otherProblem].compactMap(\.self)
        return all.isEmpty ? nil : all.joined(separator: "\n")
    }

    func choose(_ files: EffectFiles?) {
        guard let files, files != current else { return }
        current = files
        effect = nil
        info = nil
        values = []
        loadedText = []
        fileProblem = nil
        // The picture and the time belong to the effect before this one.
        shown = nil
        gpuMilliseconds = nil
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

    /// SwiftUI may still ask for a slider of the effect before this one, so it is looked up by
    /// its id, never by position.
    func value(of slider: EffectInfo.Slider) -> Float {
        position(of: slider).map { values[$0] } ?? slider.default
    }

    func setValue(_ value: Float, of slider: EffectInfo.Slider) {
        guard let index = position(of: slider) else { return }
        values[index] = value
        remember()
        draw()
    }

    func resetSliders() {
        values = info?.defaults ?? []
        remember()
        draw()
    }

    func clearOtherProblem() {
        otherProblem = nil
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
            otherProblem = LabText.badPhoto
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
            otherProblem = LabText.explain(error)
        }
    }

    private func position(of slider: EffectInfo.Slider) -> Int? {
        info?.sliders.firstIndex { $0.id == slider.id }
    }

    private func remember() {
        guard let current, let info else { return }
        remembered[current] = Dictionary(uniqueKeysWithValues: zip(info.sliders.map(\.id), values))
    }

    private func show(_ image: CGImage) {
        do {
            try use(image)
            draw()
        } catch {
            otherProblem = LabText.explain(error)
        }
    }

    private func use(_ image: CGImage) throws {
        source = try engine?.picture(image)
        original = image
    }

    private func reload() {
        guard let engine, let current else { return }
        do {
            let text: [Data]
            do {
                text = [try Data(contentsOf: current.shader), try Data(contentsOf: current.info)]
            } catch {
                // Read again next time, even when the same text comes back.
                loadedText = []
                throw error
            }
            guard text != loadedText else { return }
            loadedText = text
            let new = try engine.load(current)
            // Keep what the sliders said, also when another effect was shown in between.
            let old = remembered[current] ?? [:]
            values = new.info.sliders.map { slider in
                min(max(old[slider.id] ?? slider.default, slider.min), slider.max)
            }
            effect = new
            info = new.info
            remember()
            fileProblem = nil
            draw()
        } catch {
            fileProblem = LabText.explain(error)
        }
    }

    private func draw() {
        guard let engine, let effect, let source else { return }
        do {
            let result = try engine.run(effect, on: source, values: values)
            shown = try result.picture.image()
            gpuMilliseconds = result.gpuMilliseconds
            otherProblem = nil
            pictureCount += 1
        } catch {
            otherProblem = LabText.explain(error)
        }
    }
}
