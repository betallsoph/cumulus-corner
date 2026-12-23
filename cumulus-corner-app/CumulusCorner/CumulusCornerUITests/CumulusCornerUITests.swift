import Testing
import XCUIAutomation

@MainActor
struct CumulusCornerUITests {
    let app = XCUIApplication()

    init() {
        app.launch()
    }

    @Test func showsTheBoothName() {
        #expect(app.staticTexts["booth-name"].waitForExistence(timeout: 10))
    }
}
