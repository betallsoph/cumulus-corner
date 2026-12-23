import SwiftUI

/// Staff window (Command-comma): what the camera offers and how fast it runs.
struct CameraSettingsView: View {
    let camera: CameraModel

    var body: some View {
        Form {
            Section(Wording.cameraTitle) {
                LabeledContent(
                    Wording.activeFormat,
                    value: camera.activeFormat?.description ?? Wording.notMeasured)
                LabeledContent(
                    Wording.pictureSize, value: camera.pictureSize ?? Wording.notMeasured)
                LabeledContent(
                    Wording.measuredRate,
                    value: camera.framesPerSecond.map { String(format: "%.1f", $0) }
                        ?? Wording.notMeasured)
            }
            Section(Wording.allFormats) {
                ForEach(Array(camera.formats.enumerated()), id: \.offset) { _, format in
                    Text(format.description).monospacedDigit().textSelection(.enabled)
                }
            }
        }
        .formStyle(.grouped)
        .frame(width: 560, height: 480)
    }
}
