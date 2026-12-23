import AppKit
import Testing
import XCUIAutomation

/// One at a time: every test launches the same app, and a second launch ends the first.
@Suite(.serialized)
@MainActor
struct CumulusCornerUITests {
    let app = XCUIApplication()

    init() {
        app.launchArguments = ["-fakeCamera", "YES"]
        app.launch()
    }

    @Test func showsTheBoothName() {
        #expect(app.staticTexts["booth-name"].waitForExistence(timeout: 10))
    }

    /// The fake camera is red on the left; in a mirror red must be on the right.
    @Test func livePictureIsMirrored() throws {
        let mirror = app.descendants(matching: .any)["mirror"].firstMatch
        #expect(mirror.waitForExistence(timeout: 10))
        #expect(app.staticTexts["camera-message"].waitForNonExistence(timeout: 10))

        let shot = try #require(NSBitmapImageRep(data: mirror.screenshot().pngRepresentation))
        func color(_ x: Double) throws -> NSColor {
            let found = shot.colorAt(
                x: Int(Double(shot.pixelsWide) * x), y: shot.pixelsHigh / 3)
            return try #require(found?.usingColorSpace(.sRGB))
        }
        // Three places on each side, because the moving white bar may cover one of them.
        let left = try [0.1, 0.2, 0.3].map(color).filter { $0.blueComponent > 0.7 && $0.redComponent < 0.5 }
        let right = try [0.7, 0.8, 0.9].map(color).filter { $0.redComponent > 0.7 && $0.blueComponent < 0.5 }
        #expect(left.count >= 2)
        #expect(right.count >= 2)
    }
}
