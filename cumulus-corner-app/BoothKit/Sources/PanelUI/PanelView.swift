import BoothKit
import SwiftUI

/// The panel inside the booth: the current screen on the left, its notes on the right.
public struct PanelView: View {
    public static let size = CGSize(width: 1024, height: 768)

    private let flow: FlowModel

    public init(flow: FlowModel) {
        self.flow = flow
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            Text(FlowText.title(flow.step))
                .font(Theme.bold(40))
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("title")
            HStack(alignment: .top, spacing: 24) {
                content.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                VStack(spacing: 16) {
                    ForEach(FlowText.notes(flow.step), id: \.body) { PlaceholderNote($0) }
                }
                .frame(width: 340)
            }
            HStack(spacing: 16) {
                if flow.step.previous != nil {
                    Button(FlowText.back) { flow.goBack() }
                        .buttonStyle(BoothButtonStyle(fill: .white))
                        .accessibilityIdentifier("back")
                }
                Button(flow.step.next == nil ? FlowText.restart : FlowText.next) {
                    flow.goForward()
                }
                .buttonStyle(BoothButtonStyle())
                .disabled(!flow.canContinue)
                .accessibilityIdentifier("next")
            }
        }
        .font(Theme.text())
        .foregroundStyle(.black)
        .padding(28)
        .frame(width: Self.size.width, height: Self.size.height)
        .background(.white)
    }

    @ViewBuilder private var content: some View {
        switch flow.step {
        case .ticket: TicketScreen(flow: flow)
        case .frame: FrameScreen(flow: flow)
        case .background: BackgroundScreen(flow: flow)
        case .character: CharacterScreen()
        case .shoot: ShootScreen(flow: flow)
        case .select: SelectScreen(flow: flow)
        case .addons: AddonsScreen(flow: flow)
        case .consent: ConsentScreen(flow: flow)
        case .done: Color.clear
        }
    }
}

private struct TicketScreen: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 20) {
            HStack(spacing: 10) {
                ForEach(0..<FlowModel.codeLength, id: \.self) { index in
                    Text(index < flow.digits.count ? String(Array(flow.digits)[index]) : " ")
                        .font(Theme.bold(36))
                        .frame(width: 64, height: 76)
                        .boxed(radius: Theme.buttonRadius)
                }
            }
            Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                ForEach(0..<3, id: \.self) { row in
                    GridRow {
                        ForEach(1..<4, id: \.self) { column in key(row * 3 + column) }
                    }
                }
                GridRow {
                    Color.clear.frame(height: 1)
                    key(0)
                    Button(FlowText.delete) { flow.deleteDigit() }
                }
            }
            .buttonStyle(BoothButtonStyle(fill: .white))
            .frame(width: 434)
        }
        .frame(maxWidth: .infinity)
    }

    private func key(_ digit: Int) -> some View {
        Button("\(digit)") { flow.type(digit) }.accessibilityIdentifier("key-\(digit)")
    }
}

/// A tile that stays pressed in while chosen, like the package cards on the ticket page.
private struct TileButton: View {
    var name: String
    var isChosen: Bool
    var height: CGFloat = 180
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(name).frame(maxWidth: .infinity, minHeight: height)
        }
        .buttonStyle(ChoiceStyle(isChosen: isChosen))
        .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}

private struct ChoiceStyle: ButtonStyle {
    var isChosen: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.bold())
            .multilineTextAlignment(.center)
            .padding(.horizontal, 12)
            .frame(maxWidth: .infinity, minHeight: Theme.buttonHeight)
            .modifier(
                Boxed(
                    fill: isChosen ? Theme.blue200 : .white, radius: Theme.cardRadius,
                    isPressed: isChosen || configuration.isPressed)
            )
            .contentShape(.rect)
    }
}

private struct EmptyTile: View {
    var name = ""
    var height: CGFloat = 180

    var body: some View {
        Text(name)
            .foregroundStyle(Theme.zinc500)
            .multilineTextAlignment(.center)
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: height)
            .dashed()
    }
}

private struct FrameScreen: View {
    let flow: FlowModel

    var body: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 16) {
            GridRow {
                TileButton(name: FlowText.thickFrame, isChosen: flow.frameTile == 0, height: 200) {
                    flow.frameTile = 0
                }
                EmptyTile(name: FlowText.frameLater, height: 200)
            }
            GridRow {
                EmptyTile(name: FlowText.frameLater, height: 200)
                EmptyTile(name: FlowText.frameLater, height: 200)
            }
        }
    }
}

private struct BackgroundScreen: View {
    let flow: FlowModel

    var body: some View {
        HStack(spacing: 16) {
            ForEach(Array(FlowText.backgrounds.enumerated()), id: \.offset) { index, name in
                TileButton(name: name, isChosen: flow.backgroundTile == index, height: 220) {
                    flow.backgroundTile = index
                }
            }
        }
    }
}

private struct CharacterScreen: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            row(FlowText.characters)
            row(FlowText.poses).padding(.top, 12)
        }
    }

    @ViewBuilder private func row(_ name: String) -> some View {
        Text(name).font(Theme.bold(24))
        HStack(spacing: 16) {
            ForEach(0..<4, id: \.self) { _ in EmptyTile(height: 150) }
        }
    }
}

private struct ShootScreen: View {
    let flow: FlowModel

    var body: some View {
        VStack(spacing: 24) {
            Button { flow.shoot() } label: {
                Text(FlowText.shoot).font(Theme.bold(48)).frame(maxWidth: .infinity, minHeight: 240)
            }
            .buttonStyle(BoothButtonStyle())
            Text(FlowText.shotCount(flow.shotCount)).font(Theme.bold(28))
        }
    }
}

private struct SelectScreen: View {
    let flow: FlowModel

    var body: some View {
        Grid(horizontalSpacing: 16, verticalSpacing: 16) {
            ForEach(0..<2, id: \.self) { row in
                GridRow {
                    ForEach(1..<5, id: \.self) { column in photo(row * 4 + column) }
                }
            }
        }
    }

    private func photo(_ number: Int) -> some View {
        let isPicked = flow.pickedPhotos.contains(number)
        return Button { flow.togglePhoto(number) } label: {
            Text("\(number)").font(Theme.bold(32)).frame(maxWidth: .infinity, minHeight: 170)
        }
        .buttonStyle(PhotoStyle(isPicked: isPicked))
        .accessibilityAddTraits(isPicked ? .isSelected : [])
    }
}

private struct PhotoStyle: ButtonStyle {
    var isPicked: Bool

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .modifier(
                Boxed(
                    fill: isPicked ? Theme.blue200 : Theme.zinc200, radius: Theme.cardRadius,
                    isPressed: isPicked || configuration.isPressed)
            )
            .contentShape(.rect)
    }
}

private struct AddonsScreen: View {
    @Bindable var flow: FlowModel

    var body: some View {
        VStack(spacing: 16) {
            VStack(alignment: .leading, spacing: 12) {
                Text(FlowText.extraPrint).font(Theme.bold())
                HStack(spacing: 12) {
                    Button(FlowText.minus) { flow.changeExtraPrints(by: -1) }
                    Text("\(flow.extraPrints)").font(Theme.bold(28)).frame(width: 80)
                    Button(FlowText.plus) { flow.changeExtraPrints(by: 1) }
                }
                .buttonStyle(BoothButtonStyle(fill: .white))
            }
            .padding(16)
            .boxed()
            VStack(alignment: .leading, spacing: 12) {
                Text(FlowText.digital).font(Theme.bold())
                HStack(spacing: 12) {
                    ChoiceButton(name: FlowText.on, isChosen: flow.wantsDigital) {
                        flow.wantsDigital = true
                    }
                    ChoiceButton(name: FlowText.off, isChosen: !flow.wantsDigital) {
                        flow.wantsDigital = false
                    }
                }
            }
            .padding(16)
            .boxed()
            HStack {
                Text(FlowText.total)
                Spacer()
                Text(FlowText.money(flow.totalVnd))
            }
            .font(Theme.bold(28))
            HStack(spacing: 12) {
                ChoiceButton(name: FlowText.payAtCounter, isChosen: flow.payWay == .counter) {
                    flow.payWay = .counter
                }
                ChoiceButton(name: FlowText.payByQr, isChosen: flow.payWay == .qr) {
                    flow.payWay = .qr
                }
            }
        }
    }
}

private struct ChoiceButton: View {
    var name: String
    var isChosen: Bool
    var action: () -> Void

    var body: some View {
        Button(name, action: action)
            .buttonStyle(ChoiceStyle(isChosen: isChosen))
            .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}

private struct ConsentScreen: View {
    @Bindable var flow: FlowModel

    var body: some View {
        VStack(spacing: 20) {
            row(FlowText.tv, answer: $flow.allowsTv)
            row(FlowText.mosaic, answer: $flow.allowsMosaic)
        }
    }

    private func row(_ question: String, answer: Binding<Bool?>) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(question).font(Theme.bold(24))
            HStack(spacing: 12) {
                ChoiceButton(name: FlowText.yes, isChosen: answer.wrappedValue == true) {
                    answer.wrappedValue = true
                }
                ChoiceButton(name: FlowText.no, isChosen: answer.wrappedValue == false) {
                    answer.wrappedValue = false
                }
            }
        }
        .padding(16)
        .boxed()
    }
}
