import AppKit
import Foundation
import Metal
import Testing
import XCUIAutomation

/// One at a time: every test launches the same app, and a second launch ends the first.
@Suite(.serialized)
@MainActor
struct CumulusCornerUITests {
    let app = XCUIApplication()

    init() {
        app.launchArguments = [
            "-fakeCamera", "YES", "-tryOut", "YES", "-forgetVisit", "YES", "-countdown", "2",
        ]
        app.launch()
    }

    /// Pictures of both windows, kept with the test result so they can be looked at later.
    private func keepPictures(_ name: String) {
        for (index, window) in app.windows.allElementsBoundByIndex.enumerated() {
            Attachment.record(
                window.screenshot().pngRepresentation, named: "\(name)-\(index + 1).png")
        }
    }

    @Test func aCustomerGoesFromTheTicketToTheLastScreenAndBackToTheStart() throws {
        let title = app.staticTexts["title"]
        let next = app.buttons["next"]
        #expect(title.waitForExistence(timeout: 10))
        #expect(app.windows.count == 2)
        #expect(!next.isEnabled)
        for digit in 1...6 { app.buttons["key-\(digit)"].click() }
        next.click()

        #expect(title.value as? String == "Chọn khung")
        app.buttons["frame-temporary-strip"].click()
        keepPictures("frame")
        for expected in ["Chọn nền", "Chọn nhân vật và dáng", "Chụp ảnh"] {
            next.click()
            #expect(title.value as? String == expected)
        }

        // The booth shoots by itself. Four photos are enough for the frame, and after eight it goes
        // on alone.
        #expect(!next.isEnabled)
        try expectTheMirrorIsFlipped()
        keepPictures("shoot")
        #expect(wait { next.isEnabled || title.value as? String == "Chọn ảnh" })
        next.click()
        #expect(title.value as? String == "Chọn ảnh")
        #expect(!next.isEnabled)
        let photos = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'photo-'"))
        let count = photos.count
        #expect(count >= 4)

        // One more photo. While trying the app nobody has to pay for it.
        app.buttons["reshoot"].click()
        app.buttons["reshoot-1"].click()
        app.buttons["pay-qr"].click()
        keepPictures("reshoot")
        next.click()
        #expect(wait { app.buttons["photo-\(count + 1)"].exists })
        #expect(title.value as? String == "Chọn ảnh")
        for number in [4, 2, count + 1, 3] { app.buttons["photo-\(number)"].click() }
        #expect(next.isEnabled)
        #expect(wait { app.descendants(matching: .any)["sheet"].firstMatch.exists })
        keepPictures("select")

        for expected in [
            "Mua thêm", "Cho tiệm dùng ảnh của bạn?",
            "Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng", "Nhập mã vé",
        ] {
            next.click()
            #expect(title.value as? String == expected)
        }
        #expect(!next.isEnabled)
    }

    /// For at most 20 seconds. The waits of XCUIAutomation end early when a test takes longer than
    /// 30 seconds, see `EmptyBoothTests`.
    private func wait(until isTrue: () -> Bool) -> Bool {
        let end = ContinuousClock.now + .seconds(20)
        while !isTrue() {
            guard ContinuousClock.now < end else { return false }
            Thread.sleep(forTimeInterval: 0.2)
        }
        return true
    }

    nonisolated private static let hasMetal4 =
        MTLCreateSystemDefaultDevice()?.supportsFamily(.metal4) == true

    /// The drawn person is the red half. Only the other half may become the scene.
    @Test(.enabled(if: hasMetal4, "This machine has no Metal 4 GPU"))
    func theChosenSceneIsInTheMirror() throws {
        #expect(app.staticTexts["title"].waitForExistence(timeout: 10))
        for digit in 1...6 { app.buttons["key-\(digit)"].click() }
        for _ in 1...2 { app.buttons["next"].click() }
        let scene = app.buttons["scene-painted-evening"]
        #expect(scene.waitForExistence(timeout: 10))
        scene.click()
        let mirror = app.descendants(matching: .any)["mirror"].firstMatch
        let changed = try waitForMirror(mirror) { $0.blueComponent < 0.9 || $0.redComponent > 0.3 }
        keepPictures("background")
        #expect(changed, "the left side of the mirror is still the blue of the camera")

        for _ in 1...2 { app.buttons["next"].click() }
        #expect(try waitForMirror(mirror) { $0.blueComponent < 0.9 || $0.redComponent > 0.3 })
        let count = NSPredicate(
            format: "identifier == 'shot-count' AND NOT value BEGINSWITH %@", "Đã chụp 0")
        #expect(app.staticTexts.matching(count).firstMatch.waitForExistence(timeout: 20))
        keepPictures("shoot-scene")
    }

    /// Looks at the left side of the mirror until the color is right, for at most 10 seconds.
    private func waitForMirror(
        _ mirror: XCUIElement, _ isRight: (NSColor) -> Bool
    ) throws -> Bool {
        let end = ContinuousClock.now + .seconds(10)
        while ContinuousClock.now < end {
            let shot = try #require(NSBitmapImageRep(data: mirror.screenshot().pngRepresentation))
            let found = shot.colorAt(x: shot.pixelsWide / 5, y: shot.pixelsHigh / 3)
            if isRight(try #require(found?.usingColorSpace(.sRGB))) { return true }
            Thread.sleep(forTimeInterval: 0.2)
        }
        return false
    }

    /// The fake camera is red on the left; in a mirror red must be on the right.
    /// A screenshot shows what is on the display, and on a small display the panel's window lies
    /// over a part of the mirror, so only places outside that window are looked at.
    private func expectTheMirrorIsFlipped() throws {
        let mirror = app.descendants(matching: .any)["mirror"].firstMatch
        let panel = app.windows.containing(.button, identifier: "next").firstMatch.frame
        let place = mirror.frame
        let shot = try #require(NSBitmapImageRep(data: mirror.screenshot().pngRepresentation))
        func colors(_ places: [Double]) throws -> [NSColor] {
            try places.compactMap { x in
                let onScreen = CGPoint(
                    x: place.minX + place.width * x, y: place.minY + place.height / 3)
                guard !panel.insetBy(dx: -30, dy: -30).contains(onScreen) else { return nil }
                let found = shot.colorAt(
                    x: Int(Double(shot.pixelsWide) * x), y: shot.pixelsHigh / 3)
                return try #require(found?.usingColorSpace(.sRGB))
            }
        }
        // The moving white bar may cover one place, never two.
        let left = try colors([0.05, 0.15, 0.25, 0.35, 0.45])
        let right = try colors([0.55, 0.65, 0.75, 0.85, 0.95])
        let blue = left.filter { $0.blueComponent > 0.7 && $0.redComponent < 0.5 }
        let red = right.filter { $0.redComponent > 0.7 && $0.blueComponent < 0.5 }
        let seen: Comment = "mirror \(place), panel \(panel), left \(left), right \(right)"
        // GitHub's display is 1024 points wide and shows only the left third. That is enough:
        // blue on the left means the picture is flipped.
        #expect(left.count + right.count >= 2, seen)
        #expect(blue.count >= left.count - 1, seen)
        #expect(red.count >= right.count - 1, seen)
    }
}
