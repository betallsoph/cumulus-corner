import AppKit
import BoothMatte
import BoothRender
import Foundation
import SwiftUI
import Testing
@testable import ShaderLab

/// Skipped, and printed as skipped, only on a machine without a Metal 4 GPU. Uses the fake
/// camera, so nobody is asked for permission.
@MainActor
@Suite(.serialized, .enabled(if: Engine.isSupported, "This machine has no Metal 4 GPU"))
struct MirrorTests {
    private func wait(_ seconds: Double, for done: () -> Bool) async throws {
        let end = ContinuousClock.now + .seconds(seconds)
        while !done(), ContinuousClock.now < end { try await Task.sleep(for: .milliseconds(50)) }
    }

    @Test func measuresWithTheFakeCameraAndSavesOnlyNumbers() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "Mirror-\(UUID())")
        defer { try? FileManager.default.removeItem(at: folder) }
        let model = MirrorModel(results: folder)
        let window = NSWindow(
            contentRect: CGRect(x: 0, y: 0, width: 1180, height: 700), styleMask: [.titled],
            backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = NSHostingView(rootView: MirrorView(model: model))
        window.orderFront(nil)
        defer { window.close() }

        model.camera = .fake
        model.start()
        try await wait(20) { model.now != nil || !model.isRunning }
        #expect(model.problem == nil)
        #expect(model.isRunning)

        // Everything that can be switched while it runs.
        model.look.skin = 1
        model.hasArm = true
        model.isClear = true
        model.measure(seconds: 3)
        #expect(model.secondsLeft == 3)
        try await wait(15) { model.result != nil }
        #expect(model.result?.contains("GPU cộng lại") == true)
        #expect(model.secondsLeft == nil)

        let files = try FileManager.default.contentsOfDirectory(atPath: folder.path)
        #expect(files.map { URL(filePath: $0).pathExtension }.sorted() == ["csv", "md"])

        model.stop()
        try await wait(5) { !model.isRunning }
        #expect(!model.isRunning)
    }

    @Test func measuresEveryLevelWithoutAClick() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "Mirror-\(UUID())")
        defer { try? FileManager.default.removeItem(at: folder) }
        let model = MirrorModel(results: folder)
        let run = try #require(MirrorRun(["--mirror=1,fake"]))
        #expect(await model.measure(run))
        #expect(model.problem == nil)
        #expect(!model.isRunning)

        let tables = try FileManager.default.contentsOfDirectory(atPath: folder.path)
            .filter { $0.hasSuffix(".md") }
        for level in VisionMatte.Level.allCases {
            #expect(tables.count { $0.hasSuffix("-\(level.rawValue).md") } == 1)
        }
    }

    @Test func aRunCanSmoothSkinAndHaveAnArm() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "Mirror-\(UUID())")
        defer { try? FileManager.default.removeItem(at: folder) }
        let model = MirrorModel(results: folder)
        let run = try #require(MirrorRun(["--mirror=1,fake,fast,skin,arm"]))
        #expect(await model.measure(run))
        #expect(model.problem == nil)
        #expect(model.look.skin == 0.5 && model.hasArm)
        // The table says so, or nobody knows later what was measured.
        #expect(model.result?.contains("\(LabText.arm): \(LabText.yes)") == true)
    }

    @Test func aRunSomebodyStopsIsNotFinished() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "Mirror-\(UUID())")
        defer { try? FileManager.default.removeItem(at: folder) }
        let model = MirrorModel(results: folder)
        let run = try #require(MirrorRun(["--mirror=60,fake"]))
        let measuring = Task { await model.measure(run) }
        try await wait(20) { model.secondsLeft != nil }
        model.stop()
        #expect(await measuring.value == false)
    }

    @Test func anotherLevelStartsTheMirrorAgain() async throws {
        let model = MirrorModel()
        model.camera = .fake
        model.start()
        try await wait(20) { model.now != nil || !model.isRunning }
        model.level = .fast
        try await wait(5) { model.now == nil }
        try await wait(20) { model.now != nil }
        #expect(model.isRunning)
        #expect(model.problem == nil)
        model.stop()
        try await wait(5) { !model.isRunning }
    }
}
