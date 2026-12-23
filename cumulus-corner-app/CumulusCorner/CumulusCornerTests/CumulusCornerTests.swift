import Foundation
import Testing
@testable import CumulusCorner

struct CumulusCornerTests {
    /// macOS remembers camera permission by this identifier, so it must never change.
    @Test func bundleIdentifierIsUnchanged() {
        #expect(Bundle.main.bundleIdentifier == "com.theCumulusBrand.CumulusCorner")
    }

    @Test func cameraPermissionTextIsPresent() {
        let text = Bundle.main.object(forInfoDictionaryKey: "NSCameraUsageDescription") as? String
        #expect(text?.isEmpty == false)
    }
}
