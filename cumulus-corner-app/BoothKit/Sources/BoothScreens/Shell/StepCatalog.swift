import BoothCore
import BoothDesign
import SwiftUI

/// The one place that says which files belong to which step. After adding a case to `FlowStep`
/// the compiler points at every switch here that still needs it.
enum StepCatalog {
    static func title(_ step: FlowStep, _ language: Language) -> String {
        switch step {
        case .ticket: TicketText.title(language)
        case .frame: FrameText.title(language)
        case .background: BackgroundText.title(language)
        case .character: CharacterText.title(language)
        case .shoot: ShootText.title(language)
        case .select: SelectText.title(language)
        case .addons: AddonsText.title(language)
        case .consent: ConsentText.title(language)
        case .done: DoneText.title(language)
        }
    }

    static func notes(_ flow: FlowModel) -> [Note] {
        switch flow.step {
        case .ticket: flow.mode == .tryOut ? TicketText.tryOutNotes : []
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
        case .background: BackgroundPanel(flow: flow, pictures: pictures)
        case .character: CharacterPanel(flow: flow, pictures: pictures)
        case .shoot: ShootPanel(flow: flow, pictures: pictures)
        case .select: SelectPanel(flow: flow, pictures: pictures)
        case .addons: AddonsPanel(flow: flow, pictures: pictures)
        case .consent: ConsentPanel(flow: flow)
        case .done: DonePanel()
        }
    }

    @ViewBuilder static func bigScreen(
        _ flow: FlowModel, _ pictures: BoothPictures, _ mirror: AnyView
    ) -> some View {
        switch flow.step {
        case .ticket: TicketBig(flow: flow)
        case .frame: FrameBig(flow: flow)
        case .background: BackgroundBig(flow: flow, pictures: pictures, mirror: mirror)
        case .character: CharacterBig(flow: flow, pictures: pictures, mirror: mirror)
        case .shoot: ShootBig(flow: flow, pictures: pictures, mirror: mirror)
        case .select: SelectBig(flow: flow, pictures: pictures)
        case .addons: AddonsBig(flow: flow, pictures: pictures)
        case .consent: ConsentBig(flow: flow)
        case .done: DoneBig(flow: flow, pictures: pictures)
        }
    }
}

extension Journey {
    /// "3. Chọn nền". The last screen's title is a whole sentence, too long for a menu.
    public func menuName(of step: FlowStep) -> String {
        let name = step == .done ? "Màn cuối" : StepCatalog.title(step, .vi)
        return position(of: step).map { "\($0). \(name)" } ?? name
    }
}
