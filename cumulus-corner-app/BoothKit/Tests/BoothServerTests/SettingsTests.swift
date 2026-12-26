import BoothCore
import Foundation
import Testing
@testable import BoothServer

struct SettingsTests {
    private func parse(_ json: String) throws -> BoothSettings {
        try BoothSettings.parse(Data(json.utf8))
    }

    @Test func readsTheFileOfOneBooth() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        #expect(try BoothSettings.read(in: folder) == nil)

        let json = """
            {
              "format": 1,
              "gateway": "http://192.168.1.10:8080",
              "deviceKey": "ccd_secret",
              "booth": 2,
              "downloadPage": "https://anh.example.vn"
            }
            """
        try Data(json.utf8).write(to: folder.appending(path: "booth.json"))
        let settings = try #require(try BoothSettings.read(in: folder))
        #expect(settings.gateway == URL(string: "http://192.168.1.10:8080"))
        #expect(settings.booth == BoothIdentity(number: 2))
        #expect(settings.downloadLink(for: "abc") == "https://anh.example.vn/s/abc")
    }

    @Test func theDownloadPageMayComeLater() throws {
        let settings = try parse(#"{"gateway":"http://shop.local:8080/","deviceKey":"k","booth":1}"#)
        #expect(settings.downloadLink(for: "abc") == nil)
        let slash = try parse(
            #"{"gateway":"http://a","deviceKey":"k","booth":1,"downloadPage":"https://b.vn/"}"#)
        #expect(slash.downloadLink(for: "abc") == "https://b.vn/s/abc")
    }

    @Test func aBoothCanLeaveFeaturesOut() throws {
        func features(_ list: String) throws -> BoothSettings {
            try parse(#"{"gateway":"http://a","deviceKey":"k","booth":1\#(list)}"#)
        }
        #expect(try features("").features == Feature.standard)
        #expect(try features(#","features":[]"#).features == [])
        let some = try features(#","features":["video","pose-game","video"]"#)
        #expect(some.features == [.video, .poseGame] && some.unknownFeatures.isEmpty)
    }

    /// The file may be for a newer app. The booth opens anyway, and staff can read the word.
    @Test func aFeatureNobodyKnowsIsShownToStaff() throws {
        let settings = try parse(
            #"{"gateway":"http://a","deviceKey":"k","booth":1,"features":["video","hologram"]}"#)
        #expect(settings.features == [.video] && settings.unknownFeatures == ["hologram"])
    }

    static let mistakes: [(String, SettingsError)] = [
        ("{", .unreadable),
        (#"{"gateway":"http://a","deviceKey":"k","booth":"one"}"#, .unreadable),
        (#"{"format":2,"gateway":"http://a","deviceKey":"k","booth":1}"#, .unknownFormat(2)),
        (#"{"deviceKey":"k","booth":1}"#, .badField("gateway")),
        (#"{"gateway":"192.168.1.10:8080","deviceKey":"k","booth":1}"#, .badField("gateway")),
        (#"{"gateway":"http://a","deviceKey":"","booth":1}"#, .badField("deviceKey")),
        (#"{"gateway":"http://a","deviceKey":"k k","booth":1}"#, .badField("deviceKey")),
        (#"{"gateway":"http://a","deviceKey":"k","booth":0}"#, .badField("booth")),
        (
            #"{"gateway":"http://a","deviceKey":"k","booth":1,"downloadPage":"soon"}"#,
            .badField("downloadPage")
        ),
    ]

    @Test(arguments: mistakes)
    func aMistakeIsNamed(json: String, problem: SettingsError) {
        #expect(throws: problem) { try parse(json) }
    }

    @Test func theKeyIsNeverWrittenDown() throws {
        let settings = try parse(#"{"gateway":"http://a","deviceKey":"ccd_secret","booth":1}"#)
        var dumped = ""
        dump(settings, to: &dumped)
        for text in ["\(settings)", String(reflecting: settings), dumped, "\(GatewayClient(settings))"] {
            #expect(!text.contains("ccd_secret"), "\(text)")
        }
    }

    @Test func codesAreTwentyTwoSafeCharactersAndNeverTheSame() throws {
        let codes = (0..<500).map { _ in VisitCode.make() }
        for code in codes {
            #expect(try /[A-Za-z0-9_-]{22}/.wholeMatch(in: code) != nil, "\(code)")
        }
        #expect(Set(codes).count == codes.count)
    }

    @Test func aCodeIsSixteenBytes() {
        struct Ones: RandomNumberGenerator {
            mutating func next() -> UInt64 { .max }
        }
        var ones = Ones()
        #expect(VisitCode.make(using: &ones) == "_____________________w")
    }

    @Test func waitsLongerAfterEveryFailureButNeverOverTenSeconds() {
        let wanted: [Duration] = [
            .seconds(1), .seconds(2), .seconds(5), .seconds(10), .seconds(10), .seconds(10),
        ]
        #expect((1...6).map { Retry.delay(afterFailures: $0) } == wanted)
    }
}
