import BoothKit
import PanelUI
import SwiftUI

/// The Studio Display in front of the customers.
struct BigScreenView: View {
    static let size = CGSize(width: 1280, height: 720)

    let flow: FlowModel

    var body: some View {
        content
            .foregroundStyle(.black)
            .padding(48)
            .frame(width: Self.size.width, height: Self.size.height)
            .background(.white)
    }

    @ViewBuilder private var content: some View {
        switch flow.step {
        case .ticket:
            VStack(spacing: 24) {
                Text(FlowText.booth).font(Theme.bold(120))
                Text(FlowText.bigTicket).font(Theme.text(44))
            }
        case .frame:
            // A sheet of paper with a thick white border around the picture.
            PictureBox(FlowText.bigFrame, size: 28)
                .padding(44)
                .frame(width: 400, height: 600)
                .boxed(radius: 0)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Theme.zinc100)
        case .background: PictureBox(FlowText.bigBackground, size: 36)
        case .character: PictureBox(FlowText.bigCharacter, size: 36)
        case .shoot: PictureBox(FlowText.bigShoot, size: 36)
        case .select: SelectedSheet(picked: flow.pickedPhotos)
        case .addons: AddonSummary(flow: flow)
        case .consent: PictureBox(FlowText.bigConsent, size: 36)
        case .done:
            Text(FlowText.title(.done))
                .font(Theme.bold(64))
                .multilineTextAlignment(.center)
        }
    }
}

/// A gray sheet with empty places; the first chosen photos fill them in order.
private struct SelectedSheet: View {
    var picked: [Int]

    var body: some View {
        HStack(spacing: 64) {
            Grid(horizontalSpacing: 16, verticalSpacing: 16) {
                GridRow { slot(0); slot(1) }
                GridRow { slot(2); slot(3) }
            }
            .padding(24)
            .frame(width: 400, height: 600)
            .background(Theme.zinc200)
            Text(FlowText.picked(picked))
                .font(Theme.bold(40))
                .frame(width: 480, alignment: .leading)
        }
    }

    private func slot(_ index: Int) -> some View {
        Text(index < picked.count ? "\(picked[index])" : " ")
            .font(Theme.bold(64))
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(.white)
    }
}

private struct AddonSummary: View {
    let flow: FlowModel

    var body: some View {
        HStack(spacing: 64) {
            VStack(alignment: .leading, spacing: 28) {
                line(FlowText.extraPrint, "x \(flow.extraPrints)")
                line(FlowText.digital, "x \(flow.wantsDigital ? 1 : 0)")
                Rectangle().fill(.black).frame(height: 2)
                line(FlowText.total, FlowText.money(flow.totalVnd)).font(Theme.bold(44))
                if flow.payWay == .counter { Text(FlowText.payAtCounter) }
            }
            .font(Theme.text(32))
            if flow.payWay == .qr {
                PictureBox(FlowText.bigQr, size: 28).frame(width: 320, height: 320)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func line(_ name: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(name)
            Spacer(minLength: 24)
            Text(value).fixedSize()
        }
    }
}
