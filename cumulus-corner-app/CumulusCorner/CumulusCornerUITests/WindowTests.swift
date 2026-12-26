import Testing
import XCUIAutomation

/// A booth must never start with a window missing, whatever happened the last time.
@MainActor
struct WindowTests {
    @Test func bothWindowsComeBackAfterOneWasClosedAndTheAppWasKilled() {
        let app = XCUIApplication()
        app.launchArguments = ["-fakeCamera", "YES", "-tryOut", "YES", "-forgetVisit", "YES"]
        app.launch()
        #expect(app.windows.element(boundBy: 1).waitForExistence(timeout: 10))
        app.windows.firstMatch.buttons[XCUIIdentifierCloseWindow].click()
        #expect(app.windows.count == 1)
        app.terminate()

        app.launch()
        #expect(app.windows.element(boundBy: 1).waitForExistence(timeout: 10))
        #expect(app.windows.count == 2)
    }
}
