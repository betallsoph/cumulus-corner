import BoothCore
import BoothDesign
import SwiftUI

/// The Studio Display in front of the customers.
public struct BigScreenView: View {
    public static let size = CGSize(width: 1280, height: 720)

    private let flow: FlowModel

    public init(flow: FlowModel) {
        self.flow = flow
    }

    public var body: some View {
        StepCatalog.bigScreen(flow)
            .foregroundStyle(.black)
            .padding(48)
            .frame(width: Self.size.width, height: Self.size.height)
            .background(.white)
    }
}
