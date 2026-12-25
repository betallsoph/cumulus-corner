import CoreServices
import Foundation

/// Tells when anything inside a folder changes. It watches the folder, not the open files,
/// because most editors save by putting a new file in place of the old one.
final class FolderWatcher {
    private var stream: FSEventStreamRef?
    private let onChange: () -> Void

    init(_ folder: URL, onChange: @escaping () -> Void) {
        self.onChange = onChange
        var context = FSEventStreamContext()
        context.info = Unmanaged.passUnretained(self).toOpaque()
        stream = FSEventStreamCreate(
            nil,
            { _, info, _, _, _, _ in
                // The stream runs on the main queue, see below.
                nonisolated(unsafe) let info = info
                MainActor.assumeIsolated {
                    guard let info else { return }
                    Unmanaged<FolderWatcher>.fromOpaque(info).takeUnretainedValue().onChange()
                }
            },
            &context, [folder.path] as CFArray, FSEventStreamEventId(kFSEventStreamEventIdSinceNow),
            0.05,
            FSEventStreamCreateFlags(kFSEventStreamCreateFlagFileEvents | kFSEventStreamCreateFlagNoDefer))
        guard let stream else { return }
        FSEventStreamSetDispatchQueue(stream, .main)
        FSEventStreamStart(stream)
    }

    isolated deinit {
        guard let stream else { return }
        FSEventStreamStop(stream)
        FSEventStreamInvalidate(stream)
        FSEventStreamRelease(stream)
    }
}
