import BoothCore
import CoreGraphics
import Foundation
import Observation

/// The Mac's end: keeps the iPad up to date, carries out what is pressed on it, and tells the flow
/// when it is gone.
@MainActor
@Observable
public final class PanelHost {
    /// `nil` while this booth has no iPad.
    public private(set) var pair: LinkPair?
    /// The code on the big screen while staff are pairing an iPad.
    public private(set) var code: String?
    public private(set) var isConnected = false
    private var inbox = CommandInbox()

    @ObservationIgnored private let flow: FlowModel
    @ObservationIgnored private let pictures: @MainActor () -> PanelPictures
    @ObservationIgnored private let file: PairFile
    @ObservationIgnored private let door: any LinkDoor
    @ObservationIgnored private let timing: LinkTiming
    @ObservationIgnored private var isWrongVersion = false
    @ObservationIgnored private var lastHeard = ContinuousClock.now
    @ObservationIgnored private var line: LinkLine?
    @ObservationIgnored private var wrongCodes = 0

    static let mostWrongCodes = 5

    /// `pictures` is asked again whenever something it read has changed.
    public convenience init(
        flow: FlowModel, file: PairFile = PairFile(), pictures: @escaping @MainActor () -> PanelPictures
    ) {
        self.init(flow: flow, file: file, door: BonjourDoor(), pictures: pictures)
    }

    init(
        flow: FlowModel, file: PairFile, door: any LinkDoor, timing: LinkTiming = LinkTiming(),
        pictures: @escaping @MainActor () -> PanelPictures
    ) {
        self.flow = flow
        self.file = file
        self.door = door
        self.timing = timing
        self.pictures = pictures
        pair = file.read()
    }

    // MARK: The iPad of this booth

    /// Lets the paired iPad in, again and again. Runs until the surrounding task is cancelled. Has
    /// to be started again when `pair` changes.
    public func listen() async {
        guard let pair else { return }
        lastHeard = .now
        while !Task.isCancelled {
            do {
                try await door.open(
                    for: LinkKey(pair), as: LinkService.booth, named: pair.id, refused: {},
                    visitor: { [weak self] in await self?.serve($0) })
            } catch is CancellationError {
                return
            } catch {
                log.error("nobody can connect: \(String(describing: error), privacy: .public)")
            }
            try? await Task.sleep(for: timing.connecting)
        }
    }

    /// Notices when the iPad is gone. Runs until the surrounding task is cancelled.
    public func watch() async {
        while !Task.isCancelled {
            tellTheFlow()
            try? await Task.sleep(for: timing.beat / 4)
        }
    }

    private func tellTheFlow() {
        let standing: PanelStanding =
            if let code {
                .pairing(code)
            } else if pair == nil {
                .here
            } else if isWrongVersion {
                .wrongVersion
            } else if lastHeard.duration(to: .now) > timing.silence {
                .away
            } else {
                .here
            }
        guard flow.panel != standing else { return }
        flow.panel = standing
        // Without the code.
        if case .pairing = standing { return }
        log.notice("the panel is \(String(describing: standing), privacy: .public)")
    }

    private func serve(_ channel: any LinkChannel) async {
        let line = LinkLine(channel, timing: timing) { [weak self] in self?.lastHeard = .now }
        defer { line.close() }
        do {
            guard case .hello(let version, let launch) = try await line.next(ToMac.self) else {
                return
            }
            try line.send(ToPanel.hello(version: PanelVersion.current))
            isWrongVersion = !PanelVersion.isUnderstood(version)
            tellTheFlow()
            guard !isWrongVersion else {
                return log.error("the panel's app has version \(version) of the messages")
            }
            // An iPad that starts again may leave its old connection behind.
            self.line?.close()
            self.line = line
            inbox.begin(launch: launch)
            isConnected = true
            let news = Task { await self.keepUpToDate(line) }
            defer {
                news.cancel()
                if self.line === line {
                    self.line = nil
                    isConnected = false
                }
            }
            while true {
                guard case .press(let press) = try await line.next(ToMac.self) else { continue }
                if inbox.isNew(press) { flow.carryOut(press) }
            }
        } catch {
            log.notice("a connection to the panel ended")
        }
    }

    /// Sends everything after every change. Pictures only once, right after the state that names
    /// them, so a press never waits for one.
    private func keepUpToDate(_ line: LinkLine) async {
        struct Moment: Sendable {
            var state: PanelState
            var lastCommand: Int
            var pictures: PanelPictures
        }
        let moments = Observations { @MainActor [flow, pictures, self] in
            Moment(
                state: flow.panelState, lastCommand: self.inbox.last, pictures: pictures())
        }
        var sent: [PictureName: CGImage] = [:]
        for await moment in moments {
            guard !Task.isCancelled else { return }
            let images = moment.pictures.images
            sent = sent.filter { images[$0.key] === $0.value }
            do {
                try line.send(
                    ToPanel.state(
                        moment.state, lastCommand: moment.lastCommand,
                        pictures: moment.pictures.names))
                for name in moment.pictures.names where sent[name] == nil {
                    guard let image = images[name],
                        let file = await PictureFile.make(image, for: name)
                    else { continue }
                    try line.send(ToPanel.picture(name, file))
                    sent[name] = image
                }
            } catch {
                log.error("no news for the panel: \(String(describing: error), privacy: .public)")
                return line.close()
            }
        }
    }

    // MARK: Pairing

    /// Staff want to pair an iPad. The last one keeps working until the new one is there.
    public func startPairing() {
        wrongCodes = 0
        code = LinkKey.newCode()
        tellTheFlow()
    }

    public func stopPairing() {
        code = nil
        tellTheFlow()
    }

    /// The panel is a window on this Mac again.
    public func unpair() {
        file.remove()
        pair = nil
        isWrongVersion = false
        tellTheFlow()
    }

    /// Lets in whoever types the code. Runs until the surrounding task is cancelled. Has to be
    /// started again when `code` changes.
    public func waitForPanel() async {
        guard let code else { return }
        let limit = Task {
            try? await Task.sleep(for: timing.pairing)
            if !Task.isCancelled && self.code == code { stopPairing() }
        }
        defer { limit.cancel() }
        do {
            try await door.open(
                for: LinkKey(code: code), as: LinkService.pairing, named: flow.booth.name(in: .vi),
                refused: { [weak self] in await self?.codeWasWrong() },
                visitor: { [weak self] in await self?.pairUp(over: $0) })
        } catch is CancellationError {
            return
        } catch {
            log.error("no pairing: \(String(describing: error), privacy: .public)")
            stopPairing()
        }
    }

    private func codeWasWrong() {
        wrongCodes += 1
        if wrongCodes >= Self.mostWrongCodes { stopPairing() }
    }

    private func pairUp(over channel: any LinkChannel) async {
        let line = LinkLine(channel, timing: timing)
        defer { line.close() }
        do {
            let request = try await line.next(Pairing.Request.self)
            let secret = PairSecret()
            let id = UUID().uuidString
            let key = try secret.key(with: request.publicKey, id: id)
            try line.send(
                Pairing.Answer(publicKey: secret.publicKey, id: id, booth: flow.booth))
            _ = try await line.next(Pairing.Done.self)
            let pair = LinkPair(id: id, booth: flow.booth, key: key)
            try file.save(pair)
            isWrongVersion = false
            lastHeard = .now
            self.pair = pair
            stopPairing()
            log.notice("an iPad was paired")
        } catch {
            log.error("no pairing: \(String(describing: error), privacy: .public)")
        }
    }
}
