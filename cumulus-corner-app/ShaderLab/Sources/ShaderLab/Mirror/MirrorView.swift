import AppKit
import BoothMatte
import BoothRender
import SwiftUI
import UniformTypeIdentifiers

struct MirrorView: View {
    @Bindable var model: MirrorModel
    @State private var picksScene = false

    var body: some View {
        HStack(spacing: 0) {
            VStack(spacing: 12) {
                LiveScreenView(screen: model.screen)
                    .aspectRatio(16 / 9, contentMode: .fit)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                if let problem = model.problem {
                    Text(problem)
                        .textSelection(.enabled)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(8)
                        .background(.red.opacity(0.15), in: .rect(cornerRadius: 8))
                }
                numbers
            }
            .padding()
            Divider()
            ScrollView { controls.padding() }.frame(width: 280)
        }
        .frame(minWidth: 980, minHeight: 600)
        .onDisappear { model.stop() }
        .fileImporter(isPresented: $picksScene, allowedContentTypes: [.image]) { result in
            if case .success(let file) = result { model.openScene(file) }
        }
    }

    private var isMeasuring: Bool { model.secondsLeft != nil }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 16) {
            Button(model.isRunning ? LabText.stopMirror : LabText.startMirror) {
                model.isRunning ? model.stop() : model.start()
            }
            .controlSize(.large)

            Group {
                Picker(LabText.camera, selection: $model.camera) {
                    Text(LabText.realCamera).tag(MirrorModel.Camera.real)
                    Text(LabText.fakeCamera).tag(MirrorModel.Camera.fake)
                }
                Picker(LabText.cutLevel, selection: $model.level) {
                    ForEach(VisionMatte.Level.allCases, id: \.self) { Text(LabText.name(of: $0)).tag($0) }
                }
                Button(LabText.openScene) { picksScene = true }
            }
            .disabled(isMeasuring)

            Divider()
            slider(LabText.edge, $model.look.edge)
            slider(LabText.grow, $model.look.grow, from: -1)
            slider(LabText.match, $model.look.match)
            slider(LabText.rim, $model.look.rim)
            slider(LabText.shadow, $model.look.shadow)
            slider(LabText.skin, $model.look.skin)
            Toggle(LabText.arm, isOn: $model.hasArm)
            Toggle(LabText.clearScene, isOn: $model.isClear)
            Toggle(LabText.mirrored, isOn: $model.look.mirrored)

            Divider()
            if let left = model.secondsLeft {
                Text(LabText.secondsLeft(left)).monospacedDigit()
            } else {
                HStack {
                    Button(LabText.measureShort) { model.measure(seconds: 120) }
                    Button(LabText.measureLong) { model.measure(seconds: 1200) }
                }
                .disabled(model.now == nil)
            }
            Button(LabText.openResults) { NSWorkspace.shared.open(model.resultsFolder()) }
            if let result = model.result {
                ScrollView(.horizontal) {
                    Text(result).font(.caption.monospaced()).textSelection(.enabled)
                }
            }
            Text(LabText.nothingSaved).font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var numbers: some View {
        if let now = model.now {
            Text(LabText.line(now)).monospacedDigit().frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Text(LabText.mirrorHint).foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func slider(_ name: String, _ value: Binding<Float>, from: Float = 0) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(name)
                Spacer()
                Text(value.wrappedValue.formatted(.number.precision(.fractionLength(2)))).monospacedDigit()
            }
            Slider(value: value, in: from...1)
        }
    }
}
