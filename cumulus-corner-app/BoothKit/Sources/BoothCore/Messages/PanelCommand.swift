/// What the customers want, as pressed on the panel. The Mac decides whether it fits the step they
/// are at. The names are sent between two apps that may differ in age: see `PanelVersion`.
public enum PanelCommand: Codable, Equatable, Sendable {
    case goForward
    case goBack
    /// A visit was interrupted. Does it go on?
    case answer(InterruptedVisit.Answer)

    /// The code being typed stays on the panel. These two are never sent.
    case type(Int)
    case deleteDigit
    /// The whole code, once it is typed.
    case sendCode(String)

    case chooseFrame(String)
    /// `nil` keeps the booth's own backdrop.
    case chooseScene(String?)
    case smoothSkin(Bool)
    /// `nil`: nobody stands next to the customers.
    case chooseCharacter(String?)
    case togglePose(String)
    case togglePhoto(Int)

    case openReshoot
    case chooseReshoot(String)
    /// How to pay for what is being bought at this step.
    case pay(Payment.Way)
    case changeOrder
    /// One more, or one less with -1.
    case changePrints(Int)
    case wantDigital(Bool)
    case buyNothing

    case allowTv(Bool)
    case allowMosaic(Bool)
}

extension FlowModel {
    /// Every button of the panel ends up here. On the Mac a press counts at once. On the iPad it
    /// goes to the Mac, and the screen changes when the Mac says so.
    public func press(_ command: PanelCommand) {
        guard let toMac else { return carryOut(command) }
        switch command {
        case .type, .deleteDigit: carryOut(command)
        case .goForward where step == .ticket: toMac(.sendCode(choices.ticket.digits))
        default: toMac(command)
        }
    }

    /// Does nothing when the command does not fit where the visit is.
    public func carryOut(_ command: PanelCommand) {
        if case .answer(let answer) = command { return self.answer(answer) }
        guard interrupted == nil else { return }
        switch command {
        case .goForward: return goForward()
        case .goBack: return goBack()
        default: break
        }
        switch step {
        case .ticket: enterTicket(command)
        case .frame, .background, .character: chooseLook(command)
        case .select: choosePhotos(command)
        case .addons: chooseAddons(command)
        case .consent: consent(command)
        case .shoot, .done: break
        }
    }

    private func enterTicket(_ command: PanelCommand) {
        switch command {
        case .type(let digit): if 0...9 ~= digit { choices.ticket.type(digit) }
        case .deleteDigit: choices.ticket.deleteDigit()
        case .sendCode(let code): if choices.ticket.fill(code) { goForward() }
        default: break
        }
    }

    private func chooseLook(_ command: PanelCommand) {
        switch (step, command) {
        case (.frame, .chooseFrame(let id)):
            if let frame = frames.first(where: { $0.id == id }) { chooseFrame(frame) }
        case (.background, .chooseScene(let id)):
            if id == nil || scenes.contains(where: { $0.id == id }) {
                choices.background.sceneID = id
            }
        case (.background, .smoothSkin(let isOn)): choices.background.smoothsSkin = isOn
        case (.character, .chooseCharacter(let id)):
            if id == nil || characters.contains(where: { $0.id == id }) {
                choices.character.characterID = id
            }
        case (.character, .togglePose(let id)):
            if Pose.all.contains(where: { $0.id == id }) { choices.character.togglePose(id) }
        default: break
        }
    }

    private func choosePhotos(_ command: PanelCommand) {
        guard isBuyingReshoot else {
            switch command {
            case .togglePhoto(let number):
                if number > 0 && number <= choices.shoot.count { togglePhoto(number) }
            case .openReshoot: openReshoot()
            default: break
            }
            return
        }
        switch command {
        case .chooseReshoot(let id):
            guard choices.reshoot.payment.isChoosing else { return }
            choices.reshoot.wanted = choices.reshoot.offers.first { $0.id == id }
        case .pay(let way): choices.reshoot.payment.choose(way)
        case .changeOrder: choices.reshoot.payment.changeMind()
        default: break
        }
    }

    private func chooseAddons(_ command: PanelCommand) {
        if command == .changeOrder { return choices.addons.payment.changeMind() }
        guard choices.addons.payment.isChoosing else { return }
        switch command {
        case .changePrints(let amount): choices.addons.changeExtraPrints(by: amount)
        case .wantDigital(let wanted): choices.addons.wantsDigital = wanted
        case .pay(let way): choices.addons.payment.choose(way)
        case .buyNothing: choices.addons.chooseNothing()
        default: break
        }
    }

    private func consent(_ command: PanelCommand) {
        switch command {
        case .allowTv(let isAllowed): choices.consent.allowsTv = isAllowed
        case .allowMosaic(let isAllowed): choices.consent.allowsMosaic = isAllowed
        default: break
        }
    }
}
