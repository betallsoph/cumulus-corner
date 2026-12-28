import Foundation

/// The outbox is a folder `to-send` inside every visit, with one small file per item. Nothing
/// has to be kept in step with another place, and after a crash the files say what is left.
extension SessionFolder {
    private static let format = 1

    private struct File<Item: OutboxItem>: Codable {
        var format: Int
        var item: Item
    }

    private var toSend: URL { url.appending(path: "to-send", directoryHint: .isDirectory) }
    private var sent: URL { url.appending(path: "sent", directoryHint: .isDirectory) }

    private func name<Item: OutboxItem>(_ item: Item) -> String { "\(Item.kind)-\(item.id).json" }

    /// Call it before the first try to send. An item with the same id is replaced.
    public func keep<Item: OutboxItem>(_ item: Item) throws {
        try FileManager.default.createDirectory(at: toSend, withIntermediateDirectories: true)
        let file = try JSONEncoder().encode(File(format: Self.format, item: item))
        try file.write(to: toSend.appending(path: name(item)), options: .atomic)
    }

    /// The server has it, or nobody wants it any more. The file moves to `sent`, so staff can
    /// still find a job id.
    public func finish<Item: OutboxItem>(_ item: Item) throws {
        try FileManager.default.createDirectory(at: sent, withIntermediateDirectories: true)
        let target = sent.appending(path: name(item))
        try? FileManager.default.removeItem(at: target)
        try FileManager.default.moveItem(at: toSend.appending(path: name(item)), to: target)
    }

    public func waiting<Item: OutboxItem>(_ type: Item.Type) -> [Item] { items(in: toSend) }

    /// What `finish` put away.
    public func finished<Item: OutboxItem>(_ type: Item.Type) -> [Item] { items(in: sent) }

    /// The sheet of the package was handed over: sent or not, or held until it is paid. A visit
    /// prints it only once.
    public var hasPackagePrint: Bool {
        (waiting(PrintItem.self) + finished(PrintItem.self)).contains { $0.purpose == .package }
            || (waiting(OrderItem.self) + finished(OrderItem.self)).contains { $0.held != nil }
    }

    /// The code that opens the customers' photos, once it was handed over.
    public var visitCode: String? {
        (waiting(FilesItem.self) + finished(FilesItem.self)).first?.code
    }

    /// A file of a newer app, or a broken one, is left alone.
    private func items<Item: OutboxItem>(in place: URL) -> [Item] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: place.path)) ?? []
        return names.sorted().filter { $0.hasPrefix("\(Item.kind)-") && $0.hasSuffix(".json") }
            .compactMap { name in
                guard let data = try? Data(contentsOf: place.appending(path: name)),
                    let file = try? JSONDecoder().decode(File<Item>.self, from: data),
                    file.format == Self.format
                else { return nil }
                return file.item
            }
    }

    /// Every visit in the folder, oldest first.
    public static func all(in root: URL = root) -> [SessionFolder] {
        let names = (try? FileManager.default.contentsOfDirectory(atPath: root.path)) ?? []
        return names.sorted().filter { !$0.hasPrefix(".") }
            .map { named($0, in: root) }
    }
}
