import Testing
import XCUIAutomation

/// A booth without one of its windows stands still, and nobody would see why.
@MainActor
struct WindowTests {
    @Test func noWindowCanBeClosedAndBothComeBackAfterTheAppWasKilled() {
        let app = XCUIApplication()
        app.launchArguments = ["-fakeCamera", "YES", "-tryOut", "YES", "-forgetVisit", "YES"]
        app.launch()
        #expect(app.windows.element(boundBy: 1).waitForExistence(timeout: 10))
        for index in 0..<2 {
            let window = app.windows.element(boundBy: index)
            #expect(!window.buttons[XCUIIdentifierCloseWindow].isEnabled)
            #expect(!window.buttons[XCUIIdentifierMinimizeWindow].isEnabled)
        }
        app.typeKey("w", modifierFlags: .command)
        app.typeKey("w", modifierFlags: [.command, .option])
        #expect(app.windows.count == 2)
        app.terminate()

        app.launch()
        #expect(app.windows.element(boundBy: 1).waitForExistence(timeout: 10))
        #expect(app.windows.count == 2)
    }
}
