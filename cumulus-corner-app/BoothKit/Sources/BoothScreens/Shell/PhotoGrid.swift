import SwiftUI

/// Numbered places for photos, four in a row and at least two rows. More rows scroll.
struct PhotoGrid<Place: View>: View {
    private static var columns: Int { 4 }

    let count: Int
    let spacing: CGFloat
    @ViewBuilder let place: (Int) -> Place

    private var rows: Int { max(2, (count + Self.columns - 1) / Self.columns) }

    var body: some View {
        if rows > 2 {
            ScrollView { grid }
        } else {
            grid
        }
    }

    private var grid: some View {
        Grid(horizontalSpacing: spacing, verticalSpacing: spacing) {
            ForEach(0..<rows, id: \.self) { row in
                GridRow {
                    ForEach(1...Self.columns, id: \.self) { column in
                        place(row * Self.columns + column)
                    }
                }
            }
        }
    }
}
