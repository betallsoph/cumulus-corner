import BoothCamera
import BoothMatte
import BoothRender
import Foundation

/// Every sentence in the window.
enum LabText {
    static let effects = "Hiệu ứng"
    static let newEffect = "Hiệu ứng mới"
    static let newEffectHint = "Đặt tên, ví dụ: Nắng chiều. App tạo thư mục có sẵn hai file chạy được."
    static let create = "Tạo"
    static let cancel = "Thôi"
    static let openPhoto = "Mở ảnh"
    static let testPicture = "Ảnh thử"
    static let holdForOriginal = "Giữ để xem ảnh gốc"
    static let showFiles = "Mở thư mục"
    static let sliders = "Thanh kéo"
    static let reset = "Về số ban đầu"
    static let hint = "Sửa file .metal rồi lưu là hình đổi liền."
    static let badPhoto = "Không mở được ảnh này."

    static func gpu(_ milliseconds: Double) -> String {
        "GPU: \(milliseconds.formatted(.number.precision(.fractionLength(2)))) ms"
    }

    static func explain(_ error: any Error) -> String {
        switch error {
        case RenderError.noMetal4: "Máy này không chạy được Metal 4."
        case RenderError.unknownFormat(let format):
            "File .json ghi format \(format), app chỉ đọc được format \(EffectInfo.knownFormat)."
        case RenderError.badInfo(let place): "File .json sai ở chỗ: \(place)"
        case RenderError.shader(let problems):
            problems.map { problem in
                (problem.line.map { "Dòng \($0): " } ?? "") + problem.text
            }.joined(separator: "\n")
        case RenderError.noKernel: "File .metal phải có hàm: kernel void effect(...)"
        case RenderError.sliderCount(let shader, let info):
            "Số thanh kéo không khớp: struct Sliders trong file .metal có \(shader), file .json có \(info)."
        case RenderError.picture: badPhoto
        case RenderError.frontShape: "Hình nằm trước người phải cùng tỉ lệ với hình nền."
        case RenderError.gpu(let text): "GPU báo lỗi: \(text)"
        case is Photo.Unreadable: badPhoto
        case CameraError.notAllowed:
            "Chưa cho xài camera. Vào System Settings, Privacy & Security, Camera, bật cho app mày dùng để mở ShaderLab (Terminal hay Xcode)."
        case CameraError.noCamera: "Không thấy camera nào gắn vô máy này."
        case CameraError.noUsableFormat: "Camera này không tới được 30 hình mỗi giây."
        case CameraError.cannotConnect: "Không nối được camera, coi có app nào đang xài nó không."
        case Drafts.Problem.emptyName: "Tên phải có chữ hoặc số."
        case Drafts.Problem.taken(let name): "Đã có thư mục \(name), đặt tên khác nha."
        default: error.localizedDescription
        }
    }
}

/// The mirror window and its results.
extension LabText {
    static let mirror = "Soi gương"
    static let startMirror = "Mở camera"
    static let stopMirror = "Tắt camera"
    static let mirrorHint = "Bấm Mở camera rồi đứng trước máy, mày sẽ thấy mình trong cảnh."
    static let camera = "Camera"
    static let realCamera = "Camera của máy"
    static let fakeCamera = "Hình vẽ"
    static let cutLevel = "Tách nền"
    static let openScene = "Mở ảnh làm cảnh"
    static let edge = "Viền mềm"
    static let grow = "Nới viền"
    static let match = "Hợp màu với cảnh"
    static let rim = "Ánh sáng viền"
    static let shadow = "Bóng đổ"
    static let skin = "Mịn da"
    static let arm = "Có tay khoác vai (hình vẽ)"
    static let yes = "có"
    static let no = "không"
    static let clearScene = "Bỏ cảnh, giữ phòng thật"
    static let mirrored = "Lật như soi gương"
    static let measureShort = "Đo 2 phút"
    static let measureLong = "Đo 20 phút"
    static let openResults = "Mở thư mục kết quả"
    static let nothingSaved = "Hình camera không lưu, không gửi đi đâu. Kết quả đo chỉ có con số."
    static let window = "Khung hình"

    static func name(of level: VisionMatte.Level) -> String {
        switch level {
        case .fast: "Nhanh"
        case .balanced: "Vừa"
        case .accurate: "Kỹ"
        }
    }

    static func name(of stage: LiveStage) -> String {
        switch stage {
        case .cutout: "GPU: cắt người ra"
        case .copies: "GPU: thu nhỏ hình"
        case .compose: "GPU: ghép vô cảnh"
        case .effects: "GPU: hiệu ứng"
        case .upscale: "GPU: phóng lên 5K"
        case .show: "GPU: đưa ra cửa sổ"
        }
    }

    static func heat(_ value: Int) -> String {
        let names = ["bình thường", "hơi ấm", "nóng", "quá nóng"]
        return names.indices.contains(value) ? names[value] : "?"
    }

    static func secondsLeft(_ seconds: Int) -> String {
        "Đang đo, còn \(seconds / 60) phút \(seconds % 60) giây"
    }

    static func line(_ now: Recording.Numbers) -> String {
        var parts = [
            "\(one(now.picturesPerSecond)) hình/giây", "rớt \(now.dropped)",
            "tách nền \(one(now.matte.middle)) ms", "GPU \(one(now.gpu.middle)) ms",
        ]
        if let delay = now.delay { parts.append("trễ \(one(delay.middle)) ms") }
        parts.append("máy \(heat(now.state.heat))")
        return parts.joined(separator: " · ")
    }

    /// Every number of plan 10, one column per minute.
    static func table(_ recording: Recording, about: [String]) -> String {
        let columns: [(name: String, numbers: Recording.Numbers)] =
            recording.minutes.isEmpty
            ? recording.numbers(from: 0, to: recording.length).map { [("cả lượt", $0)] } ?? []
            : recording.minutes.compactMap { minute in
                recording.numbers(from: Double(minute - 1) * 60, to: Double(minute) * 60)
                    .map { ("phút \(minute)", $0) }
            }
        func row(_ name: String, _ value: (Recording.Numbers) -> String) -> String {
            "| \(name) | " + columns.map { value($0.numbers) }.joined(separator: " | ") + " |"
        }
        func both(_ spread: Spread?) -> String {
            spread.map { "\(one($0.middle)) / \(one($0.slow))" } ?? "không có"
        }
        var lines = about
        lines += ["Đo được \(Int(recording.length)) giây. Hai số là: số giữa / chậm nhất trong 100 hình, tính bằng ms.", ""]
        lines.append("| | " + columns.map(\.name).joined(separator: " | ") + " |")
        lines.append("|---|" + String(repeating: "---|", count: columns.count))
        lines.append(row("Hình mỗi giây") { one($0.picturesPerSecond) })
        lines.append(row("Hình bị rớt") { "\($0.dropped)" })
        lines.append(row("Chờ camera đưa hình tới") { both($0.arrival) })
        lines.append(row("Tách nền (Vision)") { both($0.matte) })
        lines.append(row("Tìm mặt (Vision)") { both($0.faces) })
        for stage in LiveStage.allCases {
            lines.append(row(name(of: stage)) { both($0.stages[stage.rawValue]) })
        }
        lines.append(row("GPU cộng lại") { both($0.gpu) })
        lines.append(row("Từ camera ra màn hình") { both($0.delay) })
        lines.append(row("Độ nóng") { heat($0.state.heat) })
        lines.append(row("Bộ nhớ") { "\(Int($0.state.memoryMegabytes)) MB" })
        return lines.joined(separator: "\n") + "\n"
    }

    private static func one(_ value: Double) -> String { String(format: "%.1f", value) }
}
