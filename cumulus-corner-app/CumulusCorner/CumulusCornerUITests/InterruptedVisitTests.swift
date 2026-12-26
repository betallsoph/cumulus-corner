import XCTest

// PATCH(2026-12-26): three starts of the app take longer than the 30 seconds after which Swift
// Testing ends every wait (Xcode 27.3, FB26035459, https://developer.apple.com/forums/thread/865429).
@MainActor
final class InterruptedVisitTests: XCTestCase {
    private let app = XCUIApplication()

    private func launch(forgetting: Bool) {
        app.launchArguments = [
            "-fakeCamera", "YES", "-tryOut", "YES", "-countdown", "5",
            "-forgetVisit", forgetting ? "YES" : "NO",
        ]
        app.launch()
    }

    private func waitForTitle(_ title: String) {
        let reached = NSPredicate(format: "identifier == 'title' AND value == %@", title)
        XCTAssert(
            app.staticTexts.matching(reached).firstMatch.waitForExistence(timeout: 15),
            "never reached \(title)")
    }

    private func keepPictures(_ name: String) {
        for (index, window) in app.windows.allElementsBoundByIndex.enumerated() {
            let picture = XCTAttachment(screenshot: window.screenshot())
            picture.name = "\(name)-\(index + 1)"
            picture.lifetime = .keepAlways
            add(picture)
        }
    }

    func testAVisitGoesOnAfterTheAppWasKilled() {
        launch(forgetting: true)
        waitForTitle("Nhập mã vé")
        for digit in 1...6 { app.buttons["key-\(digit)"].click() }
        for _ in 1...4 { app.buttons["next"].click() }
        waitForTitle("Chụp ảnh")
        let one = NSPredicate(
            format: "identifier == 'shot-count' AND value BEGINSWITH %@", "Đã chụp 1")
        XCTAssert(app.staticTexts.matching(one).firstMatch.waitForExistence(timeout: 15))
        app.terminate()

        launch(forgetting: false)
        waitForTitle("Máy vừa bị tắt ngang. Mình làm tiếp nhé?")
        keepPictures("resume")
        app.buttons["go-on"].click()
        waitForTitle("Chụp ảnh")
        XCTAssert(app.staticTexts.matching(one).firstMatch.exists)
        XCTAssert(app.staticTexts["countdown"].waitForExistence(timeout: 5), "it goes on by itself")
        app.terminate()

        launch(forgetting: false)
        waitForTitle("Máy vừa bị tắt ngang. Mình làm tiếp nhé?")
        app.buttons["finish"].click()
        waitForTitle("Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng")
        app.buttons["next"].click()
        waitForTitle("Nhập mã vé")
        app.terminate()

        launch(forgetting: false)
        waitForTitle("Nhập mã vé")
    }
}
