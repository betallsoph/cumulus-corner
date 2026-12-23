import BoothKit

/// Every sentence the Mac app shows, in one place.
enum Wording {
    static func cameraStarting(_ language: Language) -> String {
        switch language {
        case .vi: "Đang mở camera"
        case .en: "Starting the camera"
        }
    }

    static func cameraProblem(_ error: CameraError?, _ language: Language) -> String {
        switch (error, language) {
        case (.notAllowed, .vi):
            "Chưa được phép dùng camera. Mở Cài đặt hệ thống, mục Quyền riêng tư và bảo mật, Camera."
        case (.notAllowed, .en):
            "The camera is not allowed. Open System Settings, Privacy & Security, Camera."
        case (.noCamera, .vi): "Không thấy camera nào"
        case (.noCamera, .en): "No camera found"
        case (_, .vi): "Camera không mở được"
        case (_, .en): "The camera could not start"
        }
    }

    static let cameraTitle = "Camera"
    static let activeFormat = "Đang dùng"
    static let pictureSize = "Cỡ hình nhận được"
    static let measuredRate = "Số hình mỗi giây đo được"
    static let allFormats = "Mọi độ phân giải camera này có"
    static let notMeasured = "Chưa đo"
}
