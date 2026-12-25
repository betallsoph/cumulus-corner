import Darwin
import Foundation
import Synchronization

/// Takes the numbers from the loop, the GPU and the screen, whichever thread they come from.
nonisolated final class Recorder: Sendable {
    private let recording = Mutex(Recording())

    /// Forgets everything so far. `keepsAll` for a measuring run.
    func restart(keepsAll: Bool, cameraRate: Double) {
        recording.withLock {
            $0 = Recording()
            $0.keepsAll = keepsAll
            $0.cameraRate = cameraRate
        }
    }

    func add(_ shot: Recording.Shot) {
        recording.withLock { $0.add(shot, state: Machine.state) }
    }

    func wasShown(_ time: Double, at moment: Double) {
        recording.withLock { $0.wasShown(time, at: moment) }
    }

    var latest: Recording.Numbers? { recording.withLock { $0.latest } }
    var length: Double { recording.withLock { $0.length } }
    var all: Recording { recording.withLock { $0 } }
}

/// The Mac this runs on. Its name and its owner are never read.
nonisolated enum Machine {
    /// For example "Mac16,12, Apple M4, macOS 27.3".
    static var description: String {
        let system = ProcessInfo.processInfo.operatingSystemVersion
        return [
            read("hw.model"), read("machdep.cpu.brand_string"),
            "macOS \(system.majorVersion).\(system.minorVersion)",
        ].joined(separator: ", ")
    }

    static func state() -> MachineState {
        var usage = rusage_info_current()
        let result = withUnsafeMutablePointer(to: &usage) { pointer in
            pointer.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) {
                proc_pid_rusage(getpid(), RUSAGE_INFO_CURRENT, $0)
            }
        }
        return MachineState(
            heat: ProcessInfo.processInfo.thermalState.rawValue,
            memoryMegabytes: result == 0 ? Double(usage.ri_phys_footprint) / 1_048_576 : 0)
    }

    private static func read(_ name: String) -> String {
        var size = 0
        guard sysctlbyname(name, nil, &size, nil, 0) == 0, size > 0 else { return "?" }
        var bytes = [UInt8](repeating: 0, count: size)
        guard sysctlbyname(name, &bytes, &size, nil, 0) == 0 else { return "?" }
        return String(decoding: bytes.prefix { $0 != 0 }, as: UTF8.self)
    }
}
