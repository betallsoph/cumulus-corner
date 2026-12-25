import CoreGraphics

// Prints how many normal windows of one program are on the screen.
let owner = Int(CommandLine.arguments[1])!
let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
print(
    all.filter {
        ($0[kCGWindowOwnerPID as String] as? Int) == owner && ($0[kCGWindowLayer as String] as? Int) == 0
    }.count)
