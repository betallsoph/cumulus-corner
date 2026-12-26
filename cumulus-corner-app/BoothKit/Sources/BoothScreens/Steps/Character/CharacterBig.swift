import BoothCore
import SwiftUI

/// The customers next to the character, with the pose they pressed last.
struct CharacterBig: View {
    let flow: FlowModel
    let pictures: BoothPictures
    let mirror: AnyView

    var body: some View {
        MirrorBox(flow: flow, pictures: pictures, mirror: mirror, pose: flow.chosenPoses.last)
    }
}
