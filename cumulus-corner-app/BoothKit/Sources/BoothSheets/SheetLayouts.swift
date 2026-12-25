import BoothCore
import Foundation

public enum SheetError: Error, Equatable {
    case unknownFormat(Int)
    case badLayout(String)
    case cannotDraw
    case cannotRead
}

/// The frames that come with the app, one `.json` file each in `Layouts`. The two there now are
/// temporary, until the PO designs the real ones.
public enum SheetLayouts {
    /// In the order of the file names.
    public static func all() throws -> [SheetLayout] {
        let files = Bundle.module.urls(
            forResourcesWithExtension: "json", subdirectory: "Layouts") ?? []
        return try files.sorted { $0.lastPathComponent < $1.lastPathComponent }
            .map { try read(Data(contentsOf: $0)) }
    }

    static func read(_ json: Data) throws -> SheetLayout {
        struct Header: Decodable { var format: Int }
        let format = try JSONDecoder().decode(Header.self, from: json).format
        guard format == SheetLayout.format else { throw SheetError.unknownFormat(format) }
        let layout = try JSONDecoder().decode(SheetLayout.self, from: json)
        guard layout.isUsable else { throw SheetError.badLayout(layout.id) }
        return layout
    }
}
