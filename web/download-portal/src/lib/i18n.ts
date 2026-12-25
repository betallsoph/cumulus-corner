// Download page copy — Vietnamese and English.

export type Lang = "vi" | "en";

export const dict = {
  vi: {
    shopName: "Cumulus Corner",
    switchLang: "English",
    pageTitle: "Tải ảnh · Cumulus Corner",
    loading: "Đang mở liên kết tải ảnh",
    processingTitle: "Đang chuẩn bị ảnh",
    processingBody: "Ảnh của bạn đang được xử lý. Trang sẽ tự cập nhật khi sẵn sàng.",
    readyShotDate: "Ngày chụp {date}",
    readyKeepUntil: "Giữ ảnh đến {date}",
    save: "Lưu",
    downloadAll: "Tải tất cả",
    lockedBanner:
      "Gói của bạn chưa có bản số. Mua ảnh số và video với {amount}.",
    unlock: "Mua bản số {amount}",
    unlockClosed:
      "Gói của bạn chưa có bản số. Trang này chưa mở bán, bạn hỏi nhân viên ở quầy để mua ảnh số và video nhé.",
    paymentTitle: "Thanh toán chuyển khoản",
    qrHint:
      "Nhấn giữ mã QR để lưu, rồi mở ảnh trong ứng dụng ngân hàng để quét.",
    bankName: "Ngân hàng",
    accountNumber: "Số tài khoản",
    accountName: "Chủ tài khoản",
    amount: "Số tiền",
    transferNote: "Nội dung chuyển khoản",
    copy: "Sao chép",
    copied: "Đã sao chép",
    waitingPayment: "Đang chờ xác nhận thanh toán…",
    paymentExpired: "Phiên thanh toán đã hết hạn.",
    startUnlockAgain: "Tạo lại mã thanh toán",
    close: "Đóng",
    expiredTitle: "Liên kết đã hết hạn",
    expiredBody: "Liên kết này hết hạn ngày {date}. Không còn ảnh để tải.",
    notFoundTitle: "Không tìm thấy ảnh",
    notFoundBody:
      "Vừa chụp xong thì đợi vài phút rồi mở lại. Nếu vẫn không thấy, kiểm tra liên kết trong tin nhắn Zalo hoặc mã quét trên ảnh in.",
    tooManyTitle: "Thử quá nhiều lần",
    tooManyBody: "Vui lòng thử lại sau vài phút.",
    networkTitle: "Không tải được",
    networkBody: "Mạng yếu hoặc mất kết nối. Kiểm tra mạng rồi thử lại.",
    retry: "Thử lại",
    footnote: "Ảnh chỉ dùng cho phiên chụp này và sẽ bị xóa sau ngày hết hạn.",
    mock: "Đang chạy thử bằng dữ liệu giả.",
    fullViewClose: "Đóng",
  },
  en: {
    shopName: "Cumulus Corner",
    switchLang: "Tiếng Việt",
    pageTitle: "Download photos · Cumulus Corner",
    loading: "Opening your download link",
    processingTitle: "Preparing your photos",
    processingBody: "Your photos are being prepared. This page updates when they are ready.",
    readyShotDate: "Shot on {date}",
    readyKeepUntil: "Photos kept until {date}",
    save: "Save",
    downloadAll: "Download all",
    lockedBanner:
      "Your package has no digital copy. Get digital files and video for {amount}.",
    unlock: "Buy digital copy {amount}",
    unlockClosed:
      "Your package has no digital copy. Buying on this page is not open yet, please ask at the counter to get the digital files and video.",
    paymentTitle: "Bank transfer payment",
    qrHint: "Long-press the QR code to save it, then open it in your banking app to scan.",
    bankName: "Bank",
    accountNumber: "Account number",
    accountName: "Account name",
    amount: "Amount",
    transferNote: "Transfer note",
    copy: "Copy",
    copied: "Copied",
    waitingPayment: "Waiting for payment confirmation…",
    paymentExpired: "This payment session has expired.",
    startUnlockAgain: "Start payment again",
    close: "Close",
    expiredTitle: "This link has expired",
    expiredBody: "This link expired on {date}. There are no files to download.",
    notFoundTitle: "Photos not found",
    notFoundBody:
      "If you have just left the booth, wait a few minutes and open the link again. Otherwise check the link in your Zalo message or the QR code on your printed photo.",
    tooManyTitle: "Too many attempts",
    tooManyBody: "Please try again in a few minutes.",
    networkTitle: "Could not load",
    networkBody: "The connection is weak or offline. Check your network and try again.",
    retry: "Try again",
    footnote: "Photos are only for this session and are removed after the expiry date.",
    mock: "Running with test data.",
    fullViewClose: "Close",
  },
} as const;

export type Key = keyof typeof dict.vi;

export function t(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  let s: string = dict[lang][key];
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}