export const copy = {
  pageTitle: "Bảng nhân viên",
  shopLabel: (name: string, code: string) => `${name} · ${code}`,
  bankNormal: "Ngân hàng: bình thường",
  bankOff: "Ngân hàng gián đoạn, chỉ nhận tiền mặt",
  queue: (groups: number, minutes: number) =>
    `Đang chờ: ${groups} nhóm, khoảng ${minutes} phút`,
  queueUnknown: "Đang chờ: —",
  connectionLive: "Đang cập nhật liền tay",
  connectionDown: (time: string) =>
    `Mất kết nối với máy chủ, đang thử lại · cập nhật lần cuối lúc ${time}`,
  manualTicket: "Tạo vé tay",

  columnNeedsAction: "Cần xử lý",
  columnToday: "Đơn hôm nay",
  columnIpads: "iPad ở cửa",
  needsActionEmpty: "Không có việc gì cần xử lý",

  searchPlaceholder: "Tìm mã đơn",
  filterAll: "Tất cả",
  cardAmountReceived: "Đã nhận",
  cardAmountPrice: "Giá",
  zaloFailed: "Gửi Zalo lỗi",

  status: {
    awaiting_payment: "Đang chờ tiền",
    awaiting_cash: "Chờ thu tiền mặt",
    paid: "Đã trả",
    paid_late: "Tiền về trễ",
    duplicate: "Chuyển trùng",
    wrong_amount: "Sai số tiền",
    expired: "Hết hạn",
    cancelled: "Đã hủy",
  } as const,

  reason: {
    awaiting_cash: "Chờ thu tiền mặt",
    late_no_ticket: "Tiền về trễ, chưa có vé",
    wrong_amount: "Sai số tiền",
    duplicate: "Chuyển trùng",
  } as const,

  action: {
    confirmCash: "Đã thu",
    issueTicket: "Cấp vé",
    resolve: "Đã xử lý",
    cancel: "Hủy",
    revealPin: "Hiện mã PIN",
    resetIpad: "Đưa iPad về màn chờ",
    createManual: "Tạo vé",
    handedOver: "Đã đưa khách",
  } as const,

  screen: {
    idle: "Màn chờ",
    package: "Chọn gói",
    info: "Thông tin",
    payment: "Thanh toán",
    done: "Xong",
    cash: "Trả tiền mặt",
    counter: "Mời ra quầy",
    paused: "Tạm ngưng",
  } as const,

  deviceOnline: "Đang chạy",
  deviceOffline: "Mất kết nối",
  deviceResetPending: "Đã gửi lệnh, chờ iPad nhận",

  dialogConfirm: "Xác nhận",
  dialogCancel: "Hủy bỏ",
  noteLabel: "Ghi chú",
  noteRequired: "Cần ghi chú trước khi xác nhận",

  handoverQueue: "Số thứ tự",
  handoverPin: "Mã PIN",
  handoverExpires: (time: string) => `Hết hạn lúc ${time}`,

  manualTitle: "Tạo vé tay",
  manualPeople: "Số người",
  manualAmount: "Số tiền",
  peopleUnit: "người",

  tableTime: "Giờ",
  tableCode: "Mã",
  tableStatus: "Trạng thái",
  tablePackage: "Gói",
  tableAmount: "Số tiền",
  tablePayment: "Thanh toán",
  tableQueue: "Số thứ tự",
  tableZalo: "Zalo",

  detailTitle: "Chi tiết đơn",
  detailCode: "Mã",
  detailStatus: "Trạng thái",
  detailPackage: "Gói",
  detailAmount: "Số tiền",
  detailPayment: "Thanh toán",
  detailSource: "Nguồn",
  detailCreated: "Tạo lúc",
  detailExpires: "Hết hạn",
  detailQueue: "Số thứ tự",
  detailZaloPhone: "SĐT Zalo",
  detailZaloDelivery: "Gửi Zalo",
  detailPayments: "Thanh toán",
  detailHistory: "Lịch sử",
  detailActions: "Thao tác",

  timeJustNow: "vừa xong",
  timeMinutes: (n: number) => `${n} phút`,
  timeHours: (h: number) => `${h} giờ`,
  timeHoursMinutes: (h: number, m: number) => `${h} giờ ${m} phút`,

  zaloDelivery: {
    none: "—",
    sent: "Đã gửi",
    failed: "Gửi lỗi",
  } as const,

  historyAction: {
    created: "Tạo đơn",
    payment: "Thanh toán",
    left: "Rời iPad",
    expired: "Hết hạn",
    ticket_issued: "Cấp vé",
    cash_confirmed: "Đã thu tiền mặt",
    resolved: "Đã xử lý",
    cancelled: "Đã hủy",
    pin_revealed: "Hiện mã PIN",
    zalo_sent: "Gửi Zalo",
    zalo_failed: "Gửi Zalo lỗi",
  } as const,

  paymentMethod: {
    bank: "Chuyển khoản",
    cash: "Tiền mặt",
  } as const,

  source: {
    ipad: "iPad cửa",
    manual: "Vé tay",
  } as const,

  unauthorized: "Máy này chưa được cấp quyền. Báo quản lý.",
  errorInvalid: "Yêu cầu không hợp lệ",
  errorNotFound: "Không tìm thấy đơn",
  errorConflict: "Đơn vừa thay đổi, xem lại rồi bấm lại",
  errorRetry: "Chưa làm được, thử lại",

  screenUnknown: "—",

  resetConfirm: (name: string, screen: string, code: string | null) =>
    code
      ? `${name} đang ở màn ${screen}, đơn ${code}. Đưa về màn chờ?`
      : `${name} đang ở màn ${screen}. Đưa về màn chờ?`,

  cancelConfirm: "Hủy đơn này?",
  confirmCashTitle: "Xác nhận đã thu tiền mặt?",
  issueTicketTitle: "Cấp vé cho đơn này?",
  resolveTitle: "Đánh dấu đã xử lý?",
  revealPinTitle: "Hiện mã PIN?",
} as const;