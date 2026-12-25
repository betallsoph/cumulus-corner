import BoothRender
import Foundation
import Testing

struct EffectInfoTests {
    static func json(format: Int = 1, extra: String = "", slider: String = #""min": 0, "max": 2, "default": 1"#) -> Data {
        Data(
            """
            { "format": \(format), "id": "sample", "version": 3, \(extra)
              "name": { "vi": "Mẫu", "en": "Sample" },
              "sliders": [ { "id": "light", "name": { "vi": "Sáng", "en": "Light" }, \(slider) } ] }
            """.utf8)
    }

    @Test func unknownFieldsAreIgnored() throws {
        let info = try EffectInfo(json: Self.json(extra: #""author": { "name": "someone" }, "#))
        #expect(info.id == "sample")
        #expect(info.version == 3)
        #expect(info.defaults == [1])
    }

    @Test func aNewerFormatIsAClearError() {
        #expect(throws: RenderError.unknownFormat(2)) { try EffectInfo(json: Self.json(format: 2)) }
    }

    @Test func aMissingFieldIsNamed() {
        #expect(throws: RenderError.badInfo("sliders.0.default")) {
            try EffectInfo(json: Self.json(slider: #""min": 0, "max": 2"#))
        }
    }

    @Test func aDefaultOutsideTheRangeIsRefused() {
        #expect(throws: RenderError.badInfo("light: min, max, default")) {
            try EffectInfo(json: Self.json(slider: #""min": 0, "max": 2, "default": 5"#))
        }
    }

    @Test func brokenJsonIsAnErrorNotACrash() {
        #expect(throws: RenderError.self) { try EffectInfo(json: Data("{ \"format\": 1, ".utf8)) }
    }
}
