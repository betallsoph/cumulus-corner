import XCTest

// PATCH(2026-12-26): in Swift Testing every wait of a UI test ends early 30 seconds after the test
// began (Xcode 27.3, FB26035459, https://developer.apple.com/forums/thread/865429). This test takes
// longer, so it stays with XCTest until that is fixed.
@MainActor
final class EmptyBoothTests: XCTestCase {
    /// Nobody presses anything after the ticket. The clock runs 30 times as fast.
    func testAnEmptyBoothFinishesTheVisitByItself() {
        let app = XCUIApplication()
        app.launchArguments = [
            "-fakeCamera", "YES", "-tryOut", "YES", "-forgetVisit", "YES", "-countdown", "1",
            "-clockSpeed", "30",
        ]
        app.launch()
        XCTAssert(app.staticTexts["title"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.staticTexts["time-left"].exists, "nobody hurries before the ticket")
        for digit in 1...6 { app.buttons["key-\(digit)"].click() }
        app.buttons["next"].click()
        XCTAssert(app.staticTexts["time-left"].waitForExistence(timeout: 5))

        let titles = [
            "Chọn nền", "Chụp ảnh", "Chọn ảnh",
            "Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng", "Nhập mã vé",
        ]
        for (index, expected) in titles.enumerated() {
            let reached = NSPredicate(format: "identifier == 'title' AND value == %@", expected)
            XCTAssert(
                app.staticTexts.matching(reached).firstMatch.waitForExistence(timeout: 40),
                "never reached \(expected)")
            for (window, element) in app.windows.allElementsBoundByIndex.enumerated() {
                let picture = XCTAttachment(screenshot: element.screenshot())
                picture.name = "clock-\(index + 1)-\(window + 1)"
                picture.lifetime = .keepAlways
                add(picture)
            }
        }
        XCTAssertFalse(app.staticTexts["time-left"].exists)
    }
}
