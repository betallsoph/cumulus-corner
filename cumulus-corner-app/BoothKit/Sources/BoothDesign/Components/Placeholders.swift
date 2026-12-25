import SwiftUI

/// The label, optional title and text of one placeholder note.
public struct Note: Sendable {
    public let label: String
    public let title: String?
    public let body: String

    public init(label: String, title: String? = nil, body: String) {
        self.label = label
        self.title = title
        self.body = body
    }
}

/// Marks a place that is undecided or not built yet, and explains what is missing.
public struct PlaceholderNote: View {
    private let note: Note

    public init(_ note: Note) {
        self.note = note
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(note.label)
                .font(Theme.bold())
                .padding(.horizontal, 10)
                .padding(.vertical, 4)
                .background(.white, in: .rect(cornerRadius: Theme.buttonRadius))
            if let title = note.title { Text(title).font(Theme.bold()) }
            Text(note.body).fixedSize(horizontal: false, vertical: true)
        }
        .font(Theme.text())
        .foregroundStyle(.black)
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .dashed()
    }
}

/// A dashed tile for a choice that does not exist yet.
public struct EmptyTile: View {
    private let name: String
    private let height: CGFloat

    public init(name: String = "", height: CGFloat = 180) {
        self.name = name
        self.height = height
    }

    public var body: some View {
        Text(name)
            .foregroundStyle(Theme.zinc500)
            .multilineTextAlignment(.center)
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: height)
            .dashed()
    }
}

/// A plain gray box where a picture will be.
public struct PictureBox: View {
    private let caption: String
    private let size: CGFloat

    public init(_ caption: String, size: CGFloat = 20) {
        self.caption = caption
        self.size = size
    }

    public var body: some View {
        Text(caption)
            .font(Theme.text(size))
            .foregroundStyle(Theme.zinc500)
            .multilineTextAlignment(.center)
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.zinc200)
    }
}

extension View {
    func dashed() -> some View {
        background(Theme.zinc100, in: .rect(cornerRadius: Theme.cardRadius))
            .overlay {
                RoundedRectangle(cornerRadius: Theme.cardRadius)
                    .strokeBorder(Theme.zinc500, style: StrokeStyle(lineWidth: 2, dash: [8, 6]))
            }
    }
}
