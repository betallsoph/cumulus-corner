import CoreGraphics
import Foundation
import Testing
@testable import BoothCore
@testable import BoothLink

private let folder = ProcessInfo.processInfo.environment["SHOTS"]

/// Temporary: the real iPad app on the simulator against the real end of the Mac.
@MainActor
struct SimulatorTry {

    private func say(_ words: String) {
        FileHandle.standardError.write(Data("TRY \(Date.now.ISO8601Format()) \(words)\n".utf8))
    }

    private func run(_ words: String..., environment: [String: String] = [:]) async throws {
        let process = Process()
        process.executableURL = URL(filePath: "/usr/bin/xcrun")
        process.arguments = ["simctl"] + words
        process.environment = ProcessInfo.processInfo.environment.merging(environment) { $1 }
        say("simctl \(words)")
        let status = try await withCheckedThrowingContinuation { answer in
            process.terminationHandler = { answer.resume(returning: $0.terminationStatus) }
            do { try process.run() } catch { answer.resume(throwing: error) }
        }
        say("simctl ended \(status)")
    }

    private func shoot(_ name: String, after seconds: Double = 2.5) async throws {
        try await Task.sleep(for: .seconds(seconds))
        try await run("io", "booted", "screenshot", "--type=png", "\(folder!)/\(name).png")
    }

    private func until(_ what: String, _ isTrue: () -> Bool) async throws {
        for _ in 0..<300 where !isTrue() { try await Task.sleep(for: .milliseconds(100)) }
        say("until \(what) \(isTrue())")
        try #require(isTrue(), "\(what)")
    }

    private static func picture(_ red: CGFloat, _ green: CGFloat, _ blue: CGFloat) -> CGImage {
        let context = CGContext(
            data: nil, width: 400, height: 300, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
        context.setFillColor(CGColor(srgbRed: red, green: green, blue: blue, alpha: 1))
        context.fill(CGRect(x: 0, y: 0, width: 400, height: 300))
        context.setFillColor(CGColor(gray: 1, alpha: 0.7))
        context.fillEllipse(in: CGRect(x: 120, y: 60, width: 160, height: 180))
        return context.makeImage()!
    }

    @Test(.enabled(if: folder != nil), .timeLimit(.minutes(4)))
    func theIPadPairsAndWalksThroughAVisit() async throws {
        var boxes: [SheetLayout.Box] = []
        for n in 0..<4 {
            for x in [20, 620] {
                boxes.append(.init(photo: n, x: x, y: 20 + n * 420, width: 560, height: 400))
            }
        }
        let strip = SheetLayout(
            format: 1, id: "strip", version: 1, name: .init(vi: "Dải 4 ảnh", en: "Strip"),
            width: 1200, height: 1800,
            boxes: boxes, cuts: [600])
        let flow = FlowModel(mode: .shop, layouts: [strip])
        flow.scenes = [
            BackgroundScene(id: "a", vi: "Đồi chè", en: "Tea hill"),
            BackgroundScene(id: "b", vi: "Hồ Xuân Hương", en: "Xuan Huong lake"),
        ]
        flow.characters = [BoothCharacter(id: "bear", vi: "Gấu", en: "Bear")]
        flow.choices.addons.offer = .open(.sample)
        var pictures = PanelPictures()
        pictures[.scene("a")] = Self.picture(0.3, 0.6, 0.3)
        pictures[.scene("b")] = Self.picture(0.3, 0.5, 0.8)
        pictures[.character("bear")] = Self.picture(0.6, 0.4, 0.2)
        let place = URL.temporaryDirectory.appending(path: UUID().uuidString)
        let host = PanelHost(flow: flow, file: PairFile(in: place)) { pictures }

        // Nobody has paired: the screen for staff, with the booth that waits.
        host.startPairing()
        let door = Task { await host.waitForPanel() }
        try await run("launch", "--terminate-running-process", "booted", "com.example.paneltry")
        try await shoot("00-pairing", after: 12)

        // The app types the code by itself here.
        let code = try #require(host.code)
        try await run(
            "launch", "--terminate-running-process", "booted", "com.example.paneltry",
            environment: ["SIMCTL_CHILD_PAIR_CODE": code])
        try await until("paired") { host.pair != nil }
        door.cancel()
        let listen = Task { await host.listen() }
        let watch = Task { await host.watch() }
        defer { watch.cancel() }
        try await until("connected") { host.isConnected }
        #expect(flow.panel == .here)

        try await shoot("01-ticket")
        flow.carryOut(.sendCode("123456"))
        flow.open(
            with: Ticket(
                sessionID: "ses_1", package: PhotoPackage.with(id: "cap-doi")!, people: 2,
                language: .vi))
        try await shoot("02-frame")
        flow.carryOut(.chooseFrame("strip"))
        flow.carryOut(.goForward)
        flow.carryOut(.chooseScene("a"))
        try await shoot("03-background")
        flow.carryOut(.goForward)
        try await shoot("04-character")
        flow.jump(to: .shoot)
        for number in 1...3 { pictures[.photo(number)] = Self.picture(0.2 * Double(number), 0.4, 0.5) }
        flow.choices.shoot.settle(photos: 3)
        try await shoot("05-shoot")
        for number in 4...8 { pictures[.photo(number)] = Self.picture(0.1 * Double(number), 0.3, 0.6) }
        flow.choices.shoot.settle(photos: 8)
        flow.jump(to: .select)
        flow.carryOut(.togglePhoto(2))
        flow.carryOut(.togglePhoto(5))
        try await shoot("06-select", after: 4)
        flow.jump(to: .addons)
        try await shoot("07-addons")
        flow.jump(to: .consent)
        try await shoot("08-consent")

        // The Mac's end goes away, as when the cable is pulled, and comes back.
        listen.cancel()
        try await until("away") { flow.panel == .away }
        try await shoot("09-away", after: 4)
        let again = Task { await host.listen() }
        defer { again.cancel() }
        try await until("back") { flow.panel == .here && host.isConnected }
        flow.jump(to: .done)
        try await shoot("10-done")

        // The iPad starts again in the middle.
        flow.jump(to: .addons)
        try await run("terminate", "booted", "com.example.paneltry")
        try await until("away without the iPad") { flow.panel == .away }
        try await run("launch", "booted", "com.example.paneltry")
        try await until("the iPad is back") { flow.panel == .here }
        try await shoot("11-restarted", after: 4)
    }
}
