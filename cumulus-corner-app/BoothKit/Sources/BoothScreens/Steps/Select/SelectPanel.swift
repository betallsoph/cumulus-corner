import BoothCore
import BoothDesign
import SwiftUI

struct SelectPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Grid(horizontalSpacing: 16, verticalSpacing: 16) {
                ForEach(0..<2, id: \.self) { row in
                    GridRow {
                        ForEach(1..<5, id: \.self) { column in photo(row * 4 + column) }
                    }
                }
            }
            Text(SelectText.picked(flow.choices.select.numbers.count, of: flow.photoCount))
                .font(Theme.bold(28))
        }
    }

    /// The number in the corner is the place on the sheet, not the number of the photo.
    @ViewBuilder private func photo(_ number: Int) -> some View {
        let place = flow.choices.select.numbers.firstIndex(of: number)
        if number <= flow.choices.shoot.count {
            Button { flow.togglePhoto(number) } label: {
                PhotoTile(photo: pictures.photo(number))
                    .frame(height: 150)
                    .overlay(alignment: .topLeading) {
                        if let place {
                            Text("\(place + 1)")
                                .font(Theme.bold(28))
                                .frame(width: 48, height: 48)
                                .background(Theme.blue200)
                        }
                    }
                    .padding(8)
            }
            .buttonStyle(PhotoStyle(isPicked: place != nil))
            .accessibilityAddTraits(place != nil ? .isSelected : [])
            .accessibilityIdentifier("photo-\(number)")
        } else {
            Color.clear.frame(height: 166)
        }
    }
}

private struct PhotoStyle: ButtonStyle {
    var isPicked: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .modifier(
                Boxed(
                    fill: isPicked ? Theme.blue200 : .white, radius: Theme.cardRadius,
                    isPressed: isPicked || configuration.isPressed)
            )
            .contentShape(.rect)
    }
}
