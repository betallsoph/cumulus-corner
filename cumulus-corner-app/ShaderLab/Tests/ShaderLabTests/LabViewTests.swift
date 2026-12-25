import AppKit
import BoothRender
import SwiftUI
import Testing
@testable import ShaderLab

/// Skipped, and printed as skipped, only on a machine without a Metal 4 GPU.
@MainActor
@Suite(.serialized, .enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct LabViewTests {
    /// The number of sliders goes 4, 2, 3, 4, so views made for the longer list are still around
    /// when the list gets shorter.
    @Test func switchingEffectsRebuildsTheSlidersWithoutACrash() throws {
        let model = LabModel(drafts: Drafts.folder)
        let view = NSHostingView(rootView: LabView(model: model))
        let window = NSWindow(
            contentRect: CGRect(x: 0, y: 0, width: 1180, height: 720), styleMask: [.titled],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = view
        window.orderBack(nil)
        defer { window.close() }

        var pictures: [Data] = []
        for name in ["Grade", "Grain", "Vignette", "Grade"] {
            let files = try #require(model.effects.first { $0.name == name })
            model.choose(files)
            for _ in 0..<10 {
                RunLoop.main.run(until: .now + 0.02)
                view.layoutSubtreeIfNeeded()
                view.displayIfNeeded()
            }
            let count = try #require(model.info?.sliders.count)
            #expect(model.values.count == count)
            pictures.append(try slidersPicture(of: view))
        }
        // The slider column really was drawn again for every effect.
        #expect(pictures[0] != pictures[1])
        #expect(pictures[1] != pictures[2])
        #expect(pictures[2] != pictures[3])
    }

    /// The right column, 260 wide.
    private func slidersPicture(of view: NSView) throws -> Data {
        let column = CGRect(x: view.bounds.maxX - 260, y: 0, width: 260, height: view.bounds.height)
        let picture = try #require(view.bitmapImageRepForCachingDisplay(in: column))
        view.cacheDisplay(in: column, to: picture)
        return try #require(picture.representation(using: .png, properties: [:]))
    }
}
