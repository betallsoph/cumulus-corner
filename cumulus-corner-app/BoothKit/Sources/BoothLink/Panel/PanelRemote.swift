import BoothCore
import CoreGraphics
import Foundation
import Observation

/// The iPad's end: shows what the Mac says, and tells it what is pressed.
@MainActor
@Observable
public final class PanelRemote {
    public enum Status: Equatable, Sendable {
        /// Looking for the Mac, for the first time or again.
        case searching
        case connected
        /// The two apps do not understand each other.
        case wrongVersion
    }

    public enum PairingProblem: Equatable, Sendable {
        case wrongCode
        case noAnswer
    }

    /// `nil` until staff paired this iPad with a booth.
    public private(set) var pair: LinkPair?
    public private(set) var status = Status.searching
    /// A copy of the Mac's own. `nil` until the Mac answered once.
    public private(set) var flow: FlowModel?
    public private(set) var pictures = PanelPictures()
    /// The names of the booths that are pairing right now.
    public private(set) var booths: [String] = []
    public private(set) var isPairing = false
    public private(set) var problem: PairingProblem?

    @ObservationIgnored private let file: PairFile
    @ObservationIgnored private let finder: any LinkFinder
    @ObservationIgnored private let timing: LinkTiming
    @ObservationIgnored private let version: Int
    @ObservationIgnored private let launch = UUID().uuidString
    @ObservationIgnored private var outbox = CommandOutbox()
    @ObservationIgnored private var line: LinkLine?
    @ObservationIgnored private var booth: PanelState.Booth?

    public convenience init(file: PairFile = PairFile()) {
        self.init(file: file, finder: BonjourFinder())
    }

    /// Another `version` only in tests.
    init(
        file: PairFile, finder: any LinkFinder, timing: LinkTiming = LinkTiming(),
        version: Int = PanelVersion.current
    ) {
        self.file = file
        self.finder = finder
        self.timing = timing
        self.version = version
        pair = file.read()
    }

    // MARK: The Mac of this booth

    /// Looks for the Mac and stays with it, again and again. Runs until the surrounding task is
    /// cancelled. Has to be started again when `pair` changes.
    public func run() async {
        guard let pair else { return }
        while !Task.isCancelled {
            do {
                let channel = try await finder.connect(
                    to: pair.id, of: LinkService.booth, key: LinkKey(pair),
                    within: timing.connecting)
                try await talk(over: channel)
            } catch {
                log.notice("no Mac: \(String(describing: error), privacy: .public)")
            }
            if status == .connected { status = .searching }
            try? await Task.sleep(for: timing.rest)
        }
    }

    private func talk(over channel: any LinkChannel) async throws {
        let line = LinkLine(channel, timing: timing)
        defer {
            line.close()
            if self.line === line { self.line = nil }
        }
        try line.send(ToMac.hello(version: version, launch: launch))
        guard case .hello(let mac) = try await line.next(ToPanel.self) else {
            throw LinkError.broken
        }
        guard PanelVersion.isUnderstood(version, by: mac) else { return status = .wrongVersion }
        // Other customers may stand here by now.
        pictures.dropPhotos()
        self.line = line
        // What was pressed just before the connection broke. The Mac knows what it had already.
        for press in outbox.waiting { try line.send(ToMac.press(press)) }
        while true {
            switch try await line.next(ToPanel.self) {
            case .hello: break
            case .state(let state, let lastCommand, let names):
                outbox.arrived(upTo: lastCommand)
                pictures.keep(only: names)
                show(state)
                status = .connected
            case .picture(let name, let file):
                let picture = await PictureFile.read(file)
                pictures[name] = picture
            }
        }
    }

    private func show(_ state: PanelState) {
        if let flow, booth == state.booth { return flow.follow(state) }
        let flow = FlowModel(state)
        flow.toMac = { [weak self] in self?.send($0) }
        booth = state.booth
        self.flow = flow
    }

    private func send(_ command: PanelCommand) {
        guard status == .connected, let line, let step = flow?.step else { return }
        let press = outbox.add(command, at: step)
        // It stays in the outbox until the Mac has it.
        try? line.send(ToMac.press(press))
    }

    // MARK: Pairing

    /// Runs until the surrounding task is cancelled.
    public func lookForBooths() async {
        for await names in finder.pairingBooths() { booths = names }
        booths = []
    }

    /// With the code on the big screen of that booth.
    public func pair(with booth: String, code: String) async {
        guard !isPairing else { return }
        isPairing = true
        problem = nil
        defer { isPairing = false }
        do {
            let channel = try await finder.connect(
                to: booth, of: LinkService.pairing, key: LinkKey(code: code),
                within: timing.connecting)
            let line = LinkLine(channel, timing: timing)
            defer { line.close() }
            let secret = PairSecret()
            try line.send(Pairing.Request(publicKey: secret.publicKey))
            let answer = try await line.next(Pairing.Answer.self)
            let pair = LinkPair(
                id: answer.id, booth: answer.booth,
                key: try secret.key(with: answer.publicKey, id: answer.id))
            try file.save(pair)
            try line.send(Pairing.Done())
            // The Mac hangs up once it has kept the key too.
            _ = try? await line.next(Pairing.Done.self)
            status = .searching
            self.pair = pair
        } catch LinkError.wrongKey {
            problem = .wrongCode
        } catch {
            log.error("no pairing: \(String(describing: error), privacy: .public)")
            problem = .noAnswer
        }
    }

    public func forgetProblem() {
        problem = nil
    }

    /// For another booth.
    public func unpair() {
        file.remove()
        pair = nil
        flow = nil
        booth = nil
        pictures = PanelPictures()
    }
}
