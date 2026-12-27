import BoothCore
import BoothDesign
import BoothLink
import BoothScreens
import SwiftUI

#if canImport(UIKit)
    import UIKit
#endif

/// The whole app on the iPad inside the booth. Its Xcode target only opens this.
public struct PanelRoot: View {
    @State private var remote = PanelRemote()
    @State private var pictures = BoothPictures()

    public init() {
        Theme.loadFonts()
    }

    public var body: some View {
        ScaledScreen(PanelView.size) {
            if remote.pair == nil {
                PairingView(remote: remote)
            } else if let flow = remote.flow {
                PanelView(flow: flow, pictures: pictures)
                    .overlay {
                        if remote.status != .connected {
                            WaitingView(remote: remote, language: flow.language)
                        }
                    }
            } else {
                WaitingView(remote: remote, language: .vi)
            }
        }
        .task(id: remote.pair?.id) { await remote.run() }
        .onChange(of: remote.pictures.revision) { pictures.show(remote.pictures) }
        .modifier(AlwaysOn())
    }
}

/// Covers the panel while nobody could hear a press.
struct WaitingView: View {
    let remote: PanelRemote
    let language: Language
    /// Only staff know that holding the name of the booth offers this.
    @State private var isAskingToUnpair = false

    var body: some View {
        VStack(spacing: 24) {
            Text(PanelText.waiting(remote.status, language)).font(Theme.bold(40))
            Text(PanelText.clockStands(language)).font(Theme.text(26))
            if let booth = remote.pair?.booth {
                Text(booth.name(in: language))
                    .font(Theme.text(26))
                    .foregroundStyle(Theme.zinc500)
                    .padding(24)
                    .contentShape(.rect)
                    .onLongPressGesture(minimumDuration: 3) { isAskingToUnpair = true }
            }
            if isAskingToUnpair {
                HStack(spacing: 16) {
                    Button(PanelText.keep) { isAskingToUnpair = false }
                        .buttonStyle(BoothButtonStyle())
                    Button(PanelText.unpair) { remote.unpair() }
                        .buttonStyle(BoothButtonStyle(fill: .white))
                }
                .font(Theme.text())
                .frame(width: 600)
            }
        }
        .foregroundStyle(.black)
        .multilineTextAlignment(.center)
        .padding(48)
        .frame(width: PanelView.size.width, height: PanelView.size.height)
        .background(.white)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("waiting")
    }
}

/// The iPad never goes to sleep in front of customers, and shows nothing but the booth.
private struct AlwaysOn: ViewModifier {
    func body(content: Content) -> some View {
        #if canImport(UIKit)
            content
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        #else
            content
        #endif
    }
}
