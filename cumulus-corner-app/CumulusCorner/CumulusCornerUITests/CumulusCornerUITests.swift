import Testing
import XCUIAutomation

@MainActor
struct CumulusCornerUITests {
    let app = XCUIApplication()

    init() {
        app.launch()
    }

    @Test func clicksFromTheTicketToTheLastScreenAndBackToTheStart() {
        let title = app.staticTexts["title"]
        let next = app.buttons["next"]
        #expect(title.waitForExistence(timeout: 10))
        #expect(app.windows.count == 2)
        #expect(!next.isEnabled)
        for digit in 1...6 { app.buttons["key-\(digit)"].click() }

        let titles = [
            "Nhập mã vé", "Chọn khung", "Chọn nền", "Chọn nhân vật và dáng", "Chụp ảnh",
            "Chọn ảnh", "Mua thêm", "Cho tiệm dùng ảnh của bạn?",
            "Vui lòng ra quầy thanh toán để nhận ảnh và quà tặng",
        ]
        for expected in titles {
            #expect(title.value as? String == expected)
            next.click()
        }
        #expect(title.value as? String == "Nhập mã vé")
        #expect(!next.isEnabled)
    }
}
