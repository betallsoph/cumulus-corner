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
        case RenderError.gpu(let text): "GPU báo lỗi: \(text)"
        case Drafts.Problem.emptyName: "Tên phải có chữ hoặc số."
        case Drafts.Problem.taken(let name): "Đã có thư mục \(name), đặt tên khác nha."
        default: error.localizedDescription
        }
    }
}
