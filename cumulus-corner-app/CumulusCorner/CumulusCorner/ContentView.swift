import BoothKit
import SwiftUI

/// The big screen. For now: the mirror and the booth's name.
struct ContentView: View {
    let camera: CameraModel
    private let booth = BoothIdentity(number: 1)
    private let language = Language.vi

    var body: some View {
        ZStack {
            MirrorView(camera: camera)
                .accessibilityElement()
                .accessibilityIdentifier("mirror")
            switch camera.status {
            case .starting: message(Wording.cameraStarting(language))
            case .problem(let error): message(Wording.cameraProblem(error, language))
            case .running: EmptyView()
            }
        }
        .overlay(alignment: .bottom) {
            Text(booth.name(in: language))
                .font(.system(size: 28, weight: .bold))
                .foregroundStyle(.black)
                .padding(.horizontal, 20)
                .padding(.vertical, 10)
                .background(.white)
                .accessibilityIdentifier("booth-name")
                .padding(.bottom, 24)
        }
        .frame(minWidth: 640, minHeight: 360)
        .task { await camera.run() }
    }

    private func message(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 28, weight: .medium))
            .multilineTextAlignment(.center)
            .foregroundStyle(.white)
            .padding(40)
            .accessibilityIdentifier("camera-message")
    }
}

#Preview {
    ContentView(camera: CameraModel(source: FakeCamera()))
}
