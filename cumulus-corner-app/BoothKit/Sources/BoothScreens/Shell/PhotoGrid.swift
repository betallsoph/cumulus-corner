import SwiftUI

/// Numbered places for photos, at least two rows. More rows scroll.
struct PhotoGrid<Place: View>: View {
    var columns = 4
    let count: Int
    let spacing: CGFloat
    @ViewBuilder let place: (Int) -> Place

    private var rows: Int { max(2, (count + columns - 1) / columns) }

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
                    ForEach(1...columns, id: \.self) { column in
                        place(row * columns + column)
                    }
                }
            }
        }
    }
}
