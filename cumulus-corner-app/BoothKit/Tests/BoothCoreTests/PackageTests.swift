import BoothCore
import Foundation
import Testing

/// The app holds the packages and the sample prices itself. These tests keep them the same as
/// the shared files, which the ticket page and the server read.
struct PackageTests {
    private static let data = URL(filePath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent()
        .appending(path: "shared-contracts/data")

    private func read<File: Decodable>(_ type: File.Type, _ name: String) throws -> File {
        try JSONDecoder().decode(type, from: Data(contentsOf: Self.data.appending(path: name)))
    }

    @Test func packagesAreTheSharedOnes() throws {
        struct List: Decodable {
            struct Entry: Decodable {
                var id: String
                var name: [String: String]
                var minutes: [String: Int]
                var poses: Int?
                var digital: Bool
                var outputs: [String: String]
            }
            var packages: [Entry]
        }
        let shared = try read(List.self, "packages.json").packages
        #expect(shared.map(\.id) == PhotoPackage.all.map(\.id))
        for (entry, package) in zip(shared, PhotoPackage.all) {
            #expect(entry.name == ["vi": package.name, "en": package.name])
            #expect(
                entry.minutes == [
                    "shoot": package.shootMinutes, "select": package.selectMinutes,
                    "total": package.shootMinutes + package.selectMinutes,
                ])
            #expect(entry.poses == package.poses)
            #expect(entry.digital == package.hasDigital)
            // The two large packages promise everything, so their text does not name it.
            let namesGIF = entry.outputs.values.allSatisfy { $0.contains("GIF") }
            #expect(package.hasGIF == (namesGIF || package.poses == nil))
            #expect(package.hasVideo == entry.outputs["en"]?.contains("time-lapse video"))
            #expect(package.hasVideo == entry.outputs["vi"]?.contains("video tua nhanh"))
            // "2 dải ảnh dọc 2x6. ...": two strips come from one sheet.
            let text = try #require(entry.outputs["vi"])
            let count = package.paper == .strip ? package.sheets * 2 : package.sheets
            #expect(text.hasPrefix(package.paper == .strip ? "\(count) dải ảnh" : "\(count) tấm ảnh lớn"))
        }
    }

    @Test func samplePricesAreTheSharedOnes() throws {
        struct List: Decodable {
            struct Item: Decodable {
                var id: String
                var priceVnd: Int
                var maxPerOrder: Int
                var shots: Int?
            }
            var items: [Item]
        }
        let items = try read(List.self, "addons.json").items
        let print = try #require(items.first { $0.id == "extra_print" })
        let digital = try #require(items.first { $0.id == "digital_upgrade" })
        #expect(
            AddonPrices.sample
                == AddonPrices(
                    extraPrintVnd: print.priceVnd, maxExtraPrints: print.maxPerOrder,
                    digitalVnd: digital.priceVnd,
                    reshoots: items.compactMap { item in
                        item.shots.map { Reshoot(id: item.id, priceVnd: item.priceVnd, shots: $0) }
                    }))
    }
}
