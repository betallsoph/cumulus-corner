import AppKit
import BoothRender
import SwiftUI
import UniformTypeIdentifiers

struct LabView: View {
    let model: LabModel
    @State private var showsOriginal = false
    @State private var picksPhoto = false
    @State private var asksName = false
    @State private var newName = ""

    var body: some View {
        HStack(spacing: 0) {
            list.frame(width: 220)
            Divider()
            picture.frame(maxWidth: .infinity, maxHeight: .infinity)
            Divider()
            sliders.frame(width: 260)
        }
        .frame(minWidth: 940, minHeight: 560)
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
                asksName = true
            }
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
                }
                .frame(maxHeight: 110)
                .background(.red.opacity(0.15), in: .rect(cornerRadius: 8))
            }
            HStack {
                Button(LabText.openPhoto) { picksPhoto = true }
                Button(LabText.testPicture) { model.showTestPicture() }
                Text(LabText.holdForOriginal)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(.quaternary, in: .rect(cornerRadius: 6))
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
            ForEach(Array((model.info?.sliders ?? []).enumerated()), id: \.element.id) { index, slider in
                VStack(alignment: .leading, spacing: 4) {
                    HStack {
                        Text(slider.name.vi)
                        Spacer()
                        Text(model.values[index].formatted(.number.precision(.fractionLength(2))))
                            .monospacedDigit()
                    }
                    Slider(
                        value: Binding(
                            get: { model.values[index] }, set: { model.setValue($0, at: index) }),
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
