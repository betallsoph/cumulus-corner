import AppKit
import BoothCamera
import BoothStore
import SwiftUI

/// Menu for staff: which camera to use, and where the photos are.
struct CameraCommands: Commands {
    @Bindable var studio: Studio

    var body: some Commands {
        CommandMenu("Camera") {
            Picker("Camera", selection: $studio.cameraID) {
                Text("Tự chọn, có iPhone thì lấy iPhone").tag(String?.none)
                ForEach(studio.cameras) { Text($0.name).tag(String?.some($0.id)) }
            }
            .pickerStyle(.inline)
            Button("Tìm lại camera") { studio.refreshCameras() }
            Divider()
            Button("Mở thư mục ảnh") { openPhotos() }
        }
    }

    private func openPhotos() {
        let root = SessionFolder.root
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        NSWorkspace.shared.open(studio.folder?.url ?? root)
    }
}
