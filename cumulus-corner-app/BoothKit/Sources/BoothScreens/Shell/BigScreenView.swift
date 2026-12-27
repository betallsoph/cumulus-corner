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
        Group {
            if flow.panel != .here {
                StandingBig(standing: flow.panel, language: flow.language)
            } else if let visit = flow.interrupted {
                ResumeBig(visit: visit)
            } else if let notice = flow.awayNotice {
                AwayBig(notice: notice)
            } else {
                StepCatalog.bigScreen(flow, pictures, mirror)
            }
        }
        .foregroundStyle(.black)
        .padding(48)
        .frame(width: Self.size.width, height: Self.size.height)
        .overlay(alignment: .top) { time }
        .background(.white)
    }

    /// In the empty edge above the step, so nothing moves when a line comes or goes.
    private var time: some View {
        HStack(spacing: 24) {
            if let notice = ClockText.notice(flow) { Text(notice).font(Theme.bold(22)) }
            Spacer(minLength: 0)
            if let seconds = flow.secondsLeft { TimeLeft(seconds: seconds) }
        }
        .foregroundStyle(.black)
        .padding(.horizontal, 48)
        .frame(height: 48)
    }
}
