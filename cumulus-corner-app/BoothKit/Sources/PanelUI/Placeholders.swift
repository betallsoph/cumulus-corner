import SwiftUI

/// Marks a place that is undecided or not built yet, and explains what is missing.
public struct PlaceholderNote: View {
    private let note: FlowText.Note

    public init(_ note: FlowText.Note) {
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

/// Draws a screen at its real size and shrinks or grows it to fit the window.
public struct ScaledScreen<Content: View>: View {
    private let size: CGSize
    private let content: Content

    public init(_ size: CGSize, @ViewBuilder content: () -> Content) {
        self.size = size
        self.content = content()
    }

    public var body: some View {
        GeometryReader { window in
            let scale = min(window.size.width / size.width, window.size.height / size.height)
            content
                .frame(width: size.width, height: size.height)
                .scaleEffect(scale)
                .frame(width: window.size.width, height: window.size.height)
        }
        .background(.white)
        .environment(\.colorScheme, .light)
    }
}
