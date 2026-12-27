import BoothCore
import BoothDesign
import BoothLink
import BoothScreens
import SwiftUI

/// Once per iPad, by staff: choose the booth that is waiting and type the code on its big screen.
struct PairingView: View {
    let remote: PanelRemote
    @State private var booth: String?
    @State private var code = ""

    private static let codeLength = 6

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            Text(PanelText.pairing).font(Theme.bold(40))
            Text(PanelText.howToPair).fixedSize(horizontal: false, vertical: true)
            HStack(alignment: .top, spacing: 48) {
                VStack(spacing: 16) {
                    if remote.booths.isEmpty {
                        Text(PanelText.looking).frame(maxWidth: .infinity, alignment: .leading)
                    }
                    ForEach(remote.booths, id: \.self) { name in
                        ChoiceButton(name: name, isChosen: chosen == name) { booth = name }
                    }
                }
                keypad
            }
            Spacer(minLength: 0)
        }
        .font(Theme.text())
        .foregroundStyle(.black)
        .padding(28)
        .frame(width: PanelView.size.width, height: PanelView.size.height, alignment: .topLeading)
        .background(.white)
        .task { await remote.lookForBooths() }
    }

    /// With one booth waiting there is nothing to choose.
    private var chosen: String? {
        if let booth, remote.booths.contains(booth) { return booth }
        return remote.booths.count == 1 ? remote.booths[0] : nil
    }

    private var keypad: some View {
        VStack(spacing: 16) {
            Text(code.isEmpty ? " " : code)
                .font(Theme.bold(36))
                .frame(maxWidth: .infinity, minHeight: 76)
                .boxed(radius: Theme.buttonRadius)
            Grid(horizontalSpacing: 10, verticalSpacing: 10) {
                ForEach(0..<3, id: \.self) { row in
                    GridRow {
                        ForEach(1..<4, id: \.self) { column in key(row * 3 + column) }
                    }
                }
                GridRow {
                    Color.clear.frame(height: 1)
                    key(0)
                    Button(PanelText.delete) {
                        remote.forgetProblem()
                        _ = code.popLast()
                    }
                }
            }
            .buttonStyle(BoothButtonStyle(fill: .white))
            Button(PanelText.pair) {
                guard let chosen else { return }
                Task {
                    await remote.pair(with: chosen, code: code)
                    code = ""
                }
            }
            .buttonStyle(BoothButtonStyle())
            .disabled(chosen == nil || code.count < Self.codeLength || remote.isPairing)
            if let problem = remote.problem {
                Text(PanelText.problem(problem)).font(Theme.bold())
            }
        }
        .frame(width: 434)
    }

    private func key(_ digit: Int) -> some View {
        Button("\(digit)") {
            remote.forgetProblem()
            if code.count < Self.codeLength { code += "\(digit)" }
        }
    }
}
