/// What happens when the time of a step is up. The app calls `tick` once a second.
extension FlowModel {
    public enum TimeNotice: Equatable, Sendable {
        case almostOver
        /// The minute on top, while choosing photos.
        case extraMinute
        /// The time is up, and the machine takes only the photos the frame still needs.
        case machineShoots
    }

    /// For the screens. `nil` where nobody has to hurry. A package with a number of photos is done
    /// long before the time for it is up, so there the countdown is the only clock.
    public var secondsLeft: Int? {
        guard !isLast, !isTakingBoughtPhotos, let left = choices.clock?.left(in: step) else {
            return nil
        }
        return step == .shoot && choices.shoot.poses != nil && left > 0 ? nil : left
    }

    public var timeNotice: TimeNotice? {
        guard let left = secondsLeft, let clock = choices.clock else { return nil }
        if step == .shoot && left == 0 && choices.shoot.count < photoCount { return .machineShoots }
        if step == .select && clock.hasExtra { return .extraMinute }
        return left <= StepClock.warningSeconds ? .almostOver : nil
    }

    var isTakingBoughtPhotos: Bool { step == .shoot && choices.shoot.extraLeft > 0 }

    private var isClockPaused: Bool {
        guard choices.clock?.isPauseOver == false else { return false }
        if isTakingBoughtPhotos { return true }
        guard step == .select && isBuyingReshoot else { return false }
        switch choices.reshoot.payment.order {
        case .asking, .waiting: return true
        case .choosing, .paid, .failed, .ended: return false
        }
    }

    /// One second went by.
    public func tick() {
        guard panel == .here else { return }
        if choices.clock?.left(in: step) != nil {
            if isClockPaused { choices.clock?.pause() } else { choices.clock?.tick(step) }
        }
        // A countdown always ends with its photo.
        guard !choices.shoot.isBusy else { return }
        if step == .shoot && hasNextShot {
            startShot()
        } else if choices.clock?.isOver(step) == true {
            timeIsUp()
        }
    }

    private func timeIsUp() {
        switch step {
        // What the customers see now is their choice, and no answer is a no.
        case .ticket, .frame, .background, .character, .shoot, .consent, .done: goToNextStep()
        case .select: finishChoosing()
        case .addons:
            // Otherwise the order would arrive after the customers left the step.
            if choices.addons.payment.order != .asking { goToNextStep() }
        }
    }

    private func finishChoosing() {
        guard !choices.select.isConfirmed else { return goToNextStep() }
        guard choices.clock?.hasExtra == true else {
            choices.clock?.giveExtra()
            return
        }
        // Trying again by itself would change nothing. The customers press, or call staff.
        guard !choices.select.hasFailed else { return }
        // Bought photos are never lost, and every place on the sheet needs a photo.
        guard choices.shoot.count >= photoCount && choices.shoot.extraLeft == 0 else {
            return jump(to: .shoot)
        }
        choices.reshoot.close()
        choices.select.fill(from: choices.shoot.count, limit: photoCount)
        goForward()
    }
}
