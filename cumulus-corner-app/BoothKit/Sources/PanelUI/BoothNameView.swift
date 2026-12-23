import BoothKit
import SwiftUI

/// An empty screen that only says which booth this is.
public struct BoothNameView: View {
    private let booth: BoothIdentity
    private let language: Language

    public init(booth: BoothIdentity, language: Language) {
        self.booth = booth
        self.language = language
    }

    public var body: some View {
        Text(booth.name(in: language))
            .font(.system(size: 96, weight: .bold))
            .foregroundStyle(.black)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(.white)
            .accessibilityIdentifier("booth-name")
    }
}
