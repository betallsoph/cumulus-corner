import BoothCore
import BoothDesign
import SwiftUI

struct SelectPanel: View {
    let flow: FlowModel
    let pictures: BoothPictures

    var body: some View {
        if flow.isBuyingReshoot {
            ReshootPanel(flow: flow, pictures: pictures)
        } else {
            photos
        }
    }

    private var photos: some View {
        VStack(alignment: .leading, spacing: 20) {
            // Three wide photos in a row are easier to tell apart than four small ones.
            PhotoGrid(columns: shape > 1 ? 3 : 4, count: flow.choices.shoot.count, spacing: 16) {
                photo($0)
            }
            HStack(spacing: 16) {
                Text(picked).font(Theme.bold(28))
                Spacer(minLength: 0)
                reshoot.frame(width: 240)
            }
            if flow.choices.select.hasFailed {
                Text(SelectText.failed(flow.language)).font(Theme.bold())
            } else if case .waiting = flow.choices.reshoot.payment.order {
                Text(SelectText.unpaidReshoot(flow.language)).font(Theme.bold())
            }
        }
    }

    private var shape: Double { flow.photoShape }

    /// Paid shots that are not taken yet come before anything else that could be bought.
    @ViewBuilder private var reshoot: some View {
        let left = flow.choices.shoot.extraLeft
        if left > 0 && !flow.choices.select.isConfirmed {
            Button(SelectText.shootTheRest(left, flow.language)) { flow.press(.goBack) }
                .buttonStyle(BoothButtonStyle(fill: .white))
        } else if flow.canBuyReshoot {
            Button(SelectText.reshoot(flow.language)) { flow.press(.openReshoot) }
                .buttonStyle(BoothButtonStyle(fill: .white))
                .accessibilityIdentifier("reshoot")
        }
    }

    private var picked: String {
        SelectText.picked(
            flow.choices.select.numbers.count, of: flow.photoCount, flow.language)
    }

    /// The number in the corner is the place on the sheet, not the number of the photo.
    @ViewBuilder private func photo(_ number: Int) -> some View {
        let place = flow.choices.select.numbers.firstIndex(of: number)
        if number <= flow.choices.shoot.count {
            Button { flow.press(.togglePhoto(number)) } label: {
                PhotoTile(photo: pictures.photo(number), shape: shape)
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
            Color.clear.aspectRatio(shape, contentMode: .fit).padding(8)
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
