import BoothCore
import BoothDesign
import SwiftUI

/// A frame before any photo is in it: white paper with gray places.
struct EmptySheet: View {
    let layout: SheetLayout

    var body: some View {
        Canvas { context, size in
            let scale = size.width / Double(layout.width)
            for box in layout.boxes {
                let place = CGRect(
                    x: Double(box.x) * scale, y: Double(box.y) * scale,
                    width: Double(box.width) * scale, height: Double(box.height) * scale)
                context.fill(Path(place), with: .color(Theme.zinc200))
            }
        }
        .background(.white)
        .aspectRatio(Double(layout.width) / Double(layout.height), contentMode: .fit)
        .border(.black, width: Theme.border)
    }
}
