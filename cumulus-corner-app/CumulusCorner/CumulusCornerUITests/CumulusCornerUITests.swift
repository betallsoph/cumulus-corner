import AppKit
import Foundation
import Testing
import XCUIAutomation

/// One at a time: every test launches the same app, and a second launch ends the first.
@Suite(.serialized)
@MainActor
struct CumulusCornerUITests {
    let app = XCUIApplication()

    init() {
        app.launchArguments = ["-fakeCamera", "YES", "-countdown", "1"]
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

        #expect(!next.isEnabled)
        for taken in 1...4 {
            app.buttons["shoot"].click()
            let count = NSPredicate(
                format: "identifier == 'shot-count' AND value == %@", "Đã chụp \(taken) / 8 kiểu")
            #expect(app.staticTexts.matching(count).firstMatch.waitForExistence(timeout: 10))
        }
        keepPictures("shoot")
        try expectTheMirrorIsFlipped()

        next.click()
        #expect(title.value as? String == "Chọn ảnh")
        #expect(!next.isEnabled)
        for number in [4, 2, 1, 3] { app.buttons["photo-\(number)"].click() }
        #expect(next.isEnabled)
        #expect(app.descendants(matching: .any)["sheet"].firstMatch.waitForExistence(timeout: 5))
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

    /// The fake camera is red on the left; in a mirror red must be on the right.
    private func expectTheMirrorIsFlipped() throws {
        let mirror = app.descendants(matching: .any)["mirror"].firstMatch
        let shot = try #require(NSBitmapImageRep(data: mirror.screenshot().pngRepresentation))
        func color(_ x: Double) throws -> NSColor {
            let found = shot.colorAt(x: Int(Double(shot.pixelsWide) * x), y: shot.pixelsHigh / 3)
            return try #require(found?.usingColorSpace(.sRGB))
        }
        // Three places on each side, because the moving white bar may cover one of them.
        let left = try [0.1, 0.2, 0.3].map(color)
            .filter { $0.blueComponent > 0.7 && $0.redComponent < 0.5 }
        let right = try [0.7, 0.8, 0.9].map(color)
            .filter { $0.redComponent > 0.7 && $0.blueComponent < 0.5 }
        #expect(left.count >= 2)
        #expect(right.count >= 2)
    }
}
