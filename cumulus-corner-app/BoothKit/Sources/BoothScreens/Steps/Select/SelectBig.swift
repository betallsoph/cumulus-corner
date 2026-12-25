import BoothCore
import BoothDesign
import SwiftUI

/// The sheet exactly as it will be printed. It fills up while the customers pick.
struct SelectBig: View {
    let flow: FlowModel
    let pictures: BoothPictures

    var body: some View {
        ZStack {
            Theme.zinc100
            if let sheet = pictures.sheet {
                Image(decorative: sheet, scale: 1)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .border(.black, width: Theme.border)
                    .padding(24)
                    .accessibilityElement()
                    .accessibilityIdentifier("sheet")
            }
        }
    }
}
