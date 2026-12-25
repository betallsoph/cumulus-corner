import BoothCore
import BoothDesign
import SwiftUI

struct FrameBig: View {
    let flow: FlowModel

    var body: some View {
        ZStack {
            Theme.zinc100
            if let layout = flow.layout { EmptySheet(layout: layout).padding(24) }
        }
    }
}
