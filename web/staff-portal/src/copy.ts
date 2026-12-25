export const copy = {
  pageTitle: "Bảng nhân viên",
  shopLabel: (name: string, code: string) => `${name} · ${code}`,
  bankNormal: "Ngân hàng: bình thường",
  bankOff: "Ngân hàng gián đoạn, chỉ nhận tiền mặt",
  queue: (groups: number, minutes: number) =>
    `Đang chờ: ${groups} nhóm, khoảng ${minutes} phút`,
  queueUnknown: "Đang chờ: —",
  connectionLive: "Đang cập nhật liền tay",
  loadFailed: "Chưa tải được bảng, đang thử lại",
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
    createQr: "Tạo mã QR",
    showQr: "Hiện mã QR",
    cancelOrder: "Hủy đơn",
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
  dialogClose: "Đóng",
  noteLabel: "Ghi chú",
  noteRequired: "Cần ghi chú trước khi xác nhận",

  handoverQueue: "Số thứ tự",
  handoverPin: "Mã PIN",
  handoverExpires: (time: string) => `Hết hạn lúc ${time}`,

  manualTitle: "Tạo vé tay",
  manualPeople: "Số người",
  manualAmount: "Số tiền",
  manualMethod: "Khách trả bằng",
  manualNoQr: "Lúc này chưa tạo được mã QR. Thử lại hoặc thu tiền mặt.",
  repeatOpen: (percent: number) => `Có mã vé cũ? Giảm ${percent}%`,
  repeatLabel: "Mã vé cũ (6 số)",
  repeatHint: "Vé giá thường, đã chụp hôm nay. Mỗi vé được giảm một lần.",
  repeatChecking: "Đang kiểm tra mã",
  repeatApplied: (percent: number) => `Đã giảm ${percent}% nhờ mã vé cũ`,
  repeatRefused:
    "Mã này không được giảm. Mã phải của vé giá thường, đã chụp hôm nay và chưa dùng để giảm lần nào.",
  repeatLocked: "Nhập sai nhiều lần quá. Chờ 5 phút rồi thử lại, hoặc bán giá thường.",
  repeatNotChecked: "Chưa kiểm tra được mã. Sửa một số rồi nhập lại.",

  transferTitle: (code: string) => `Đơn ${code}: khách quét mã để chuyển khoản`,
  transferEndedTitle: (code: string) => `Đơn ${code}`,
  transferQrLabel: "Mã QR chuyển khoản",
  transferMock: "Mã thử, không chuyển tiền",
  transferNote: "Nội dung",
  transferAccount: "Số tài khoản",
  transferBank: "Ngân hàng",
  transferKeptUntil: "Chờ tiền đến",
  transferWaiting: "Đang chờ tiền về. Tiền về thì mã vé tự hiện ở đây.",
  transferCloseHint:
    "Đóng hộp này đơn vẫn còn: chọn đơn trong danh sách rồi bấm Hiện mã QR để mở lại.",
  transferPaid: "Đã nhận đủ tiền, đơn có vé rồi.",
  transferCodeGone: "Mã vé đã dùng hoặc đã hết hạn.",
  transferWrongAmount: (received: string, price: string) =>
    `Khách chuyển ${received}, giá vé là ${price}. Xử lý ở cột Cần xử lý.`,
  transferExpired: "Hết giờ chờ chuyển khoản. Khách chưa chuyển thì bán vé mới.",
  transferCancelled: "Đơn này đã hủy.",
  transferLate: "Tiền về sau khi đơn đã đóng. Xử lý ở cột Cần xử lý.",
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
  discounted: (amount: string) => `Chụp lượt nữa, đã giảm ${amount}`,
  detailPayment: "Thanh toán",
  detailSource: "Nguồn",
  detailCreated: "Tạo lúc",
  detailExpires: "Hết hạn",
  detailQueue: "Số thứ tự",
  detailBooth: "Vào chụp",
  detailBoothUsed: (booth: number, time: string) => `Buồng ${booth}, lúc ${time}`,
  detailBoothNotYet: "Chưa vào",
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
    qr: "Quét mã",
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

  noOpenShiftCash: "Mở ca trước khi thu tiền mặt",

  shiftOpen: "Mở ca",
  shiftClose: "Đóng ca",
  shiftBar: (
    name: string,
    opened: string,
    opening: string,
    collected: string,
  ) =>
    `Ca của ${name}, mở ${opened}, đầu ca ${opening}, đã thu tiền mặt ${collected}`,
  shiftOpening: "Tiền đầu ca",
  shiftCollected: "Đã thu trong ca",
  shiftExpected: "Dự kiến trong két",
  shiftCounted: "Đếm thực tế",
  shiftDifference: "Chênh lệch",
  shiftStaffName: "Tên nhân viên",
  shiftCloseTitle: "Đóng ca",
  shiftOpenTitle: "Mở ca",
  shiftCloseMatch: "Khớp, không chênh lệch",
  shiftCloseSmall: (diff: string) => `Chênh lệch nhỏ ${diff}, đã ghi nhận`,
  shiftCloseAlert: (diff: string) => `Chênh lệch ${diff}, đã báo quản lý`,
  shiftEntriesTitle: "Tiền mặt trong ca",
  shiftEntryTicket: "Đơn vé",
  shiftEntryManual: "Vé tay",
  shiftEntryAddon: "Mua thêm",
  todayShiftsTitle: "Ca hôm nay",
  columnAddons: "Đơn mua thêm hôm nay",
  tableBooth: "Buồng",
  tableItems: "Món mua",

  alertBanner: (name: string, difference: string) =>
    `Ca của ${name} lệch ${difference}, đã báo quản lý khu vực và chủ tiệm`,

  addonCard: (booth: number, detail: string, totalVnd: number) => {
    const total = totalVnd
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `[Buồng ${booth}] ${detail}, đợi thu ${total}đ`;
  },
  addonStatus: {
    awaiting_cash: "Chờ thu tiền mặt",
    awaiting_payment: "Chờ thanh toán",
    paid: "Đã thu",
    cancelled: "Đã hủy",
  } as const,

  differenceLevel: {
    match: "Khớp",
    small: "Chênh nhỏ",
    alert: "Đã báo",
  } as const,

  actionAddonConfirm: "Đã thu",
  actionAddonCancel: "Hủy",
  cancelAddonTitle: "Hủy đơn mua thêm?",

  unmatchedTitle: "Tiền chưa rõ đơn",
  unmatchedReason: {
    no_order: () => "Nội dung chuyển khoản không có mã đơn nào của tiệm",
    addon_wrong_amount: (code: string) => `Đơn mua thêm ${code}: sai số tiền`,
    addon_not_waiting: (code: string) =>
      `Đơn mua thêm ${code} không còn chờ chuyển khoản`,
  } as const,
  unmatchedNote: (note: string) => `Nội dung: ${note}`,
  unmatchedNoteEmpty: "Không ghi nội dung",
  unmatchedAction: "Xử lý",
  resolvePaymentTitle: (amount: string) => `Xử lý khoản tiền ${amount}`,
  resolvePaymentCode: "Mã đơn của khách",
  resolvePaymentHint:
    "Có mã thì tiền được gắn vào đơn đó. Để trống nếu đã trả lại tiền hoặc tiền không phải của tiệm.",
  errorPaymentOrder: "Không tìm thấy đơn có mã này",

  boothLockTitle: (booth: number) => `Buồng ${booth} đang bị khóa`,
  boothLockDetail: (time: string) =>
    `Nhập sai mã vé nhiều lần liền, mở lại lúc ${time}. Vào xem khách có cần giúp không.`,
  confirmAddonCashTitle: "Xác nhận đã thu tiền mua thêm?",

  keypadClear: "Xóa hết",
  keypadDelete: "Xóa",
} as const;