import BoothCore
import BoothDesign
import SwiftUI

/// The panel inside the booth: the current screen on the left, its notes on the right.
public struct PanelView: View {
    public static let size = CGSize(width: 1024, height: 768)

    private let flow: FlowModel
    private let pictures: BoothPictures

    public init(flow: FlowModel, pictures: BoothPictures) {
        self.flow = flow
        self.pictures = pictures
    }

    private var language: Language { flow.language }

    public var body: some View {
        Group {
            if let visit = flow.interrupted {
                ResumePanel(flow: flow, visit: visit)
            } else if let notice = flow.awayNotice {
                AwayPanel(flow: flow, notice: notice)
            } else {
                step
            }
        }
        .font(Theme.text())
        .foregroundStyle(.black)
        .padding(28)
        .frame(width: Self.size.width, height: Self.size.height)
        .background(.white)
    }

    private var step: some View {
        VStack(alignment: .leading, spacing: 20) {
            header
            HStack(alignment: .top, spacing: 24) {
                StepCatalog.panel(flow, pictures).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                VStack(spacing: 16) {
                    if let notice = ClockText.notice(flow) {
                        Text(notice)
                            .font(Theme.bold())
                            .padding(16)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .boxed()
                            .accessibilityIdentifier("time-notice")
                    }
                    ForEach(StepCatalog.notes(flow), id: \.body) { PlaceholderNote($0) }
                }
                .frame(width: 340)
            }
            HStack(spacing: 16) {
                if !flow.isFirst {
                    Button(CommonText.back(language)) { flow.press(.goBack) }
                        .buttonStyle(BoothButtonStyle(fill: .white))
                        .disabled(!flow.canGoBack)
                        .accessibilityIdentifier("back")
                }
                Button(nextName) { flow.press(.goForward) }
                    .buttonStyle(BoothButtonStyle())
                    .disabled(!flow.canContinue)
                    .accessibilityIdentifier("next")
            }
        }
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline, spacing: 24) {
            Text(StepCatalog.title(flow.step, language))
                .font(Theme.bold(40))
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("title")
            Spacer(minLength: 0)
            if let ticket = flow.ticket {
                Text(CommonText.visit(ticket.package.name, people: ticket.people, language))
                    .foregroundStyle(Theme.zinc500)
                    .fixedSize()
                    .accessibilityIdentifier("visit")
            }
            if let seconds = flow.secondsLeft {
                TimeLeft(seconds: seconds).accessibilityIdentifier("time-left")
            }
        }
    }

    private var nextName: String {
        if flow.isLast { return CommonText.restart(language) }
        switch flow.nextPress {
        case .checkTicket where flow.choices.ticket.check == .noAnswer:
            return CommonText.tryAgain(language)
        case .printSheet: return SelectText.print(language)
        case .order: return CommonText.order(language)
        case .checkTicket, .goOn: return CommonText.next(language)
        }
    }
}
