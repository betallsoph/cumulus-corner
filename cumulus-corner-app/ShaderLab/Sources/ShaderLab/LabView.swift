import AppKit
import BoothRender
import SwiftUI
import UniformTypeIdentifiers

struct LabView: View {
    let model: LabModel
    /// For a measuring run, which starts as soon as the mirror window is there.
    var opensMirror = false
    @Environment(\.openWindow) private var openWindow
    @State private var showsOriginal = false
    @State private var picksPhoto = false
    @State private var asksName = false
    @State private var newName = ""
    @State private var problemHeight: CGFloat = 0

    var body: some View {
        HStack(spacing: 0) {
            list.frame(width: 220)
            Divider()
            picture.frame(maxWidth: .infinity, maxHeight: .infinity)
            Divider()
            sliders.frame(width: 260)
        }
        .frame(minWidth: 940, minHeight: 560)
        .task { if opensMirror { openWindow(id: "mirror") } }
        .fileImporter(isPresented: $picksPhoto, allowedContentTypes: [.image]) { result in
            if case .success(let file) = result { model.openPhoto(file) }
        }
        .alert(LabText.newEffect, isPresented: $asksName) {
            TextField("", text: $newName)
            Button(LabText.create) { model.createEffect(named: newName) }
            Button(LabText.cancel, role: .cancel) {}
        } message: {
            Text(LabText.newEffectHint)
        }
    }

    private var list: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(LabText.effects).font(.headline).padding([.top, .horizontal])
            List(
                model.effects, id: \.self,
                selection: Binding(get: { model.current }, set: { model.choose($0) })
            ) { files in
                VStack(alignment: .leading) {
                    Text(model.names[files] ?? files.name)
                    Text(files.name).font(.caption).foregroundStyle(.secondary)
                }
            }
            Button(LabText.newEffect) {
                newName = ""
                model.clearOtherProblem()
                asksName = true
            }
            .padding(.horizontal)
            Button(LabText.mirror) { openWindow(id: "mirror") }
                .padding([.bottom, .horizontal])
        }
    }

    private var picture: some View {
        VStack(spacing: 12) {
            Group {
                if let image = showsOriginal ? model.original : model.shown ?? model.original {
                    Image(decorative: image, scale: 1).resizable().scaledToFit()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            if let problem = model.problem {
                ScrollView {
                    Text(problem)
                        .font(.body.monospaced())
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(8)
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { problemHeight = $0 }
                }
                // As tall as its text; a long list of mistakes scrolls.
                .frame(height: min(problemHeight, 110))
                .background(.red.opacity(0.15), in: .rect(cornerRadius: 8))
            }
            HStack {
                Button(LabText.openPhoto) { picksPhoto = true }
                Button(LabText.testPicture) { model.showTestPicture() }
                Text(LabText.holdForOriginal)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(.primary.opacity(showsOriginal ? 0.3 : 0.1), in: .rect(cornerRadius: 6))
                    .gesture(
                        DragGesture(minimumDistance: 0)
                            .onChanged { _ in showsOriginal = true }
                            .onEnded { _ in showsOriginal = false })
                Spacer()
                if let time = model.gpuMilliseconds { Text(LabText.gpu(time)).monospacedDigit() }
            }
        }
        .padding()
    }

    private var sliders: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(LabText.sliders).font(.headline)
            ForEach(model.info?.sliders ?? []) { slider in
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        Text(slider.name.vi)
                        Spacer()
                        Text(model.value(of: slider).formatted(.number.precision(.fractionLength(2))))
                            .monospacedDigit()
                    }
                    Slider(
                        value: Binding(
                            get: { model.value(of: slider) }, set: { model.setValue($0, of: slider) }),
                        in: slider.min...slider.max)
                }
            }
            Button(LabText.reset) { model.resetSliders() }
            Spacer()
            Text(LabText.hint).foregroundStyle(.secondary)
            Button(LabText.showFiles) {
                if let current = model.current {
                    NSWorkspace.shared.activateFileViewerSelecting([current.shader])
                }
            }
        }
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}
