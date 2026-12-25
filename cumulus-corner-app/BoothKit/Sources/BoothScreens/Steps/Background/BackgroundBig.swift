import BoothCore
import SwiftUI

/// The customers in front of the scene they just pressed.
struct BackgroundBig: View {
    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView

    var body: some View {
        MirrorBox(flow: flow, pictures: pictures, mirror: mirror)
    }
}
