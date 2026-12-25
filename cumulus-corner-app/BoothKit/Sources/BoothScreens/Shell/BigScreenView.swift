import BoothCore
import BoothDesign
import SwiftUI

/// The screen in front of the customers. The live picture is handed in from outside.
public struct BigScreenView: View {
    public static let size = CGSize(width: 1280, height: 720)

    private let flow: FlowModel
    private let pictures: BoothPictures
    private let mirror: AnyView

    public init(flow: FlowModel, pictures: BoothPictures, mirror: some View) {
        self.flow = flow
        self.pictures = pictures
        self.mirror = AnyView(mirror)
    }

    public var body: some View {
        StepCatalog.bigScreen(flow, pictures, mirror)
            .foregroundStyle(.black)
            .padding(48)
            .frame(width: Self.size.width, height: Self.size.height)
            .background(.white)
    }
}
