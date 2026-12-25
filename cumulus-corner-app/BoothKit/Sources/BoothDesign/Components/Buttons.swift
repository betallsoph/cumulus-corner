import SwiftUI

public struct BoothButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    var fill: Color

    public init(fill: Color = Theme.blue200) {
        self.fill = fill
    }

    public func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Theme.bold())
            .foregroundStyle(.black)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, minHeight: Theme.buttonHeight)
            .modifier(
                Boxed(fill: fill, radius: Theme.buttonRadius, isPressed: configuration.isPressed)
            )
            .contentShape(.rect)
            .compositingGroup()
            .opacity(isEnabled ? 1 : 0.5)
            .animation(.easeOut(duration: 0.08), value: configuration.isPressed)
    }
}

public struct ChoiceStyle: ButtonStyle {
    private let isChosen: Bool

    public init(isChosen: Bool) {
        self.isChosen = isChosen
    }

    public func makeBody(configuration: Configuration) -> some View {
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

public struct ChoiceButton: View {
    private let name: String
    private let isChosen: Bool
    private let action: () -> Void

    public init(name: String, isChosen: Bool, action: @escaping () -> Void) {
        self.name = name
        self.isChosen = isChosen
        self.action = action
    }

    public var body: some View {
        Button(name, action: action)
            .buttonStyle(ChoiceStyle(isChosen: isChosen))
            .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}

/// A tile that stays pressed in while chosen, like the package cards on the ticket page.
public struct TileButton: View {
    private let name: String
    private let isChosen: Bool
    private let height: CGFloat
    private let action: () -> Void

    public init(name: String, isChosen: Bool, height: CGFloat = 180, action: @escaping () -> Void) {
        self.name = name
        self.isChosen = isChosen
        self.height = height
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            Text(name).frame(maxWidth: .infinity, minHeight: height)
        }
        .buttonStyle(ChoiceStyle(isChosen: isChosen))
        .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}
