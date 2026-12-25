import BoothCore
import BoothDesign
import SwiftUI

/// The one place that says which files belong to which step. After adding a case to `FlowStep`
/// the compiler points at every switch here that still needs it.
enum StepCatalog {
    static func title(_ step: FlowStep) -> String {
        switch step {
        case .ticket: TicketText.title
        case .frame: FrameText.title
        case .background: BackgroundText.title
        case .character: CharacterText.title
        case .shoot: ShootText.title
        case .select: SelectText.title
        case .addons: AddonsText.title
        case .consent: ConsentText.title
        case .done: DoneText.title
        }
    }

    static func notes(_ step: FlowStep) -> [Note] {
        switch step {
        case .ticket: TicketText.notes
        case .frame: FrameText.notes
        case .background: BackgroundText.notes
        case .character: CharacterText.notes
        case .shoot: ShootText.notes
        case .select: SelectText.notes
        case .addons: AddonsText.notes
        case .consent: ConsentText.notes
        case .done: DoneText.notes
        }
    }

    @ViewBuilder static func panel(
        _ flow: FlowModel, _ pictures: BoothPictures
    ) -> some View {
        switch flow.step {
        case .ticket: TicketPanel(flow: flow)
        case .frame: FramePanel(flow: flow)
        case .background: BackgroundPanel(flow: flow)
        case .character: CharacterPanel()
        case .shoot: ShootPanel(flow: flow, pictures: pictures)
        case .select: SelectPanel(flow: flow, pictures: pictures)
        case .addons: AddonsPanel(flow: flow)
        case .consent: ConsentPanel(flow: flow)
        case .done: DonePanel()
        }
    }

    @ViewBuilder static func bigScreen(
        _ flow: FlowModel, _ pictures: BoothPictures, _ mirror: AnyView
    ) -> some View {
        switch flow.step {
        case .ticket: TicketBig()
        case .frame: FrameBig(flow: flow)
        case .background: BackgroundBig()
        case .character: CharacterBig()
        case .shoot: ShootBig(flow: flow, pictures: pictures, mirror: mirror)
        case .select: SelectBig(flow: flow, pictures: pictures)
        case .addons: AddonsBig(flow: flow)
        case .consent: ConsentBig()
        case .done: DoneBig()
        }
    }
}

extension Journey {
    /// "3. Chọn nền". The last screen's title is a whole sentence, too long for a menu.
    public func menuName(of step: FlowStep) -> String {
        let name = step == .done ? "Màn cuối" : StepCatalog.title(step)
        return position(of: step).map { "\($0). \(name)" } ?? name
    }
}
