import BoothKit
import PanelUI
import SwiftUI

struct ContentView: View {
    var body: some View {
        BoothNameView(booth: BoothIdentity(number: 1), language: .vi)
    }
}

#Preview {
    ContentView()
}
