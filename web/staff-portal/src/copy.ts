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
    reopenTicket: "Mở lại mã vé",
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
    ticket_reopened: "Mở lại mã vé",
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
  reopenTicketTitle: "Khách nhập mã rồi mà chưa chụp được? Mở lại thì khách nhận mã mới.",
  /** By the server's error code. */
  reopenTicketErrors: {
    already_printed: "Lượt này đã in hoặc đang chờ in, không mở lại được",
    discount_taken: "Khách đã dùng mã này mua vé giảm giá, không mở lại được",
    no_open_shift: "Mở ca trước khi mở lại mã vé",
    print_offline: "Chưa hỏi được lượt này in chưa, chờ chút rồi thử lại",
  },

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
    awaiting_cash: "Chờ trả ở quầy",
    awaiting_payment: "Đang chờ quét mã",
    paid: "Đã thu",
    cancelled: "Đã hủy",
  } as const,

  differenceLevel: {
    match: "Khớp",
    small: "Chênh nhỏ",
    alert: "Đã báo",
  } as const,

  actionAddonConfirm: "Đã thu tiền mặt",
  actionAddonQr: "Hiện mã QR",
  actionAddonCancel: "Hủy",
  cancelAddonTitle: "Hủy đơn mua thêm?",
  addonCardQr: "Đang chờ khách quét mã",
  reshootHint:
    "Thu tiền xong máy mới in ảnh. Khách không lấy nữa thì bấm Hủy, máy in bằng mấy tấm chụp lần đầu.",
  reshootPaid: "Đã nhận đủ tiền. Máy in ảnh cho khách liền.",
  cancelReshootTitle: "Hủy đơn chụp lại? Máy sẽ in bằng mấy tấm chụp lần đầu.",
  addonQrTitle: (booth: number) => `Buồng ${booth}: khách quét mã để trả tiền mua thêm`,
  addonQrLoading: "Đang lấy mã QR",
  addonQrWaiting: "Đang chờ tiền về. Tiền về thì máy tự làm tiếp phần mua thêm.",
  addonQrCloseHint: "Đóng hộp này đơn vẫn còn ở cột Cần xử lý, bấm Hiện mã QR để mở lại.",
  addonQrPaid: "Đã nhận đủ tiền mua thêm.",
  addonQrExpired: "Mã đã hết hạn. Khách chưa chuyển thì hiện mã mới.",
  addonNoQr: "Chưa tạo được mã QR. Thu tiền mặt giúp khách, hoặc thử lại sau.",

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

  columnPrinters: "Máy in",
  printerNone: "Chưa có máy in nào",
  printerUnknown: "Chưa rõ máy in",
  printDown: "Không kết nối được phần in, đang thử lại",
  printerState: {
    idle: "Sẵn sàng",
    printing: "Đang in",
    stopped: "Đang dừng",
    offline: "Mất kết nối",
  } as const,
  paperLeft: (left: number, tray: number) => `Còn ${left}/${tray} tờ giấy`,
  paperLow: "sắp hết giấy",
  inkLeft: (inks: string) => `Mực: ${inks}`,
  printWaiting: (jobs: number) => `Đang chờ in: ${jobs} lệnh`,
  printJobsOpen: "Danh sách in hôm nay",
  paperLoaded: "Đã nạp giấy",
  paperTitle: (printer: string) => `Nạp giấy cho ${printer}`,
  paperCount: "Số tờ có trong khay lúc này",
  paperHint: (tray: number) =>
    `Đếm cả tờ còn sót lại. Khay chứa nhiều nhất ${tray} tờ. Bảng đếm lùi từ số này.`,

  printKind: {
    package: "Ảnh trong gói",
    extra: "In thêm",
    reprint: "In lại",
  } as const,
  printState: {
    waiting: "Đang chờ in",
    printing: "Đang in",
    done: "Đã in xong",
    stuck: "Bị dừng",
    cancelled: "Đã hủy",
  } as const,
  printCopies: (n: number) => `${n} bản`,
  printBooth: (booth: number) => `Buồng ${booth}`,
  /** What stopped the printer, and what staff do about it. */
  printProblem: {
    paper_empty: {
      title: "Hết giấy",
      todo: "Cho giấy vào khay rồi bấm Đã nạp giấy ở khung Máy in. Ảnh tự in tiếp.",
    },
    paper_jam: {
      title: "Kẹt giấy",
      todo: "Mở nắp, nhẹ tay rút tờ bị kẹt ra rồi đóng nắp lại. Ảnh tự in tiếp. Chưa thấy chạy thì bấm Thử lại.",
    },
    cover_open: {
      title: "Nắp máy in đang mở",
      todo: "Đóng chặt nắp máy in. Ảnh tự in tiếp. Chưa thấy chạy thì bấm Thử lại.",
    },
    ink_empty: {
      title: "Hết mực",
      todo: "Đổ thêm đúng màu mực đang hết. Ảnh tự in tiếp. Chưa thấy chạy thì bấm Thử lại.",
    },
    printer_offline: {
      title: "Máy in mất kết nối",
      todo: "Xem máy in đã bật chưa và còn nối với máy tính không. Có kết nối lại thì ảnh tự in tiếp.",
    },
    too_slow: {
      title: "In lâu quá",
      todo: "Ra xem máy in. Giấy vẫn đang chạy thì chờ thêm. Máy đứng yên thì bấm Thử lại.",
    },
    unknown: {
      title: "Máy in báo lỗi lạ",
      todo: "Xem máy in và khay giấy ra. Ảnh chưa ra thì bấm Thử lại. Ảnh ra rồi thì bấm Hủy in. Vẫn lỗi thì báo quản lý.",
    },
  } as const,
  printNote: (note: string) => `Ghi chú: ${note}`,
  printRetry: "Thử lại",
  printReprint: "In lại",
  printCancel: "Hủy in",
  printStillStuck: "Máy in chưa in tiếp được. Làm xong việc ở trên rồi bấm lại.",
  printCancelTitle: (booth: number, copies: number) =>
    `Hủy lệnh in của buồng ${booth}, ${copies} bản?`,
  reprintTitle: (booth: number) => `In lại ảnh của buồng ${booth}`,
  reprintCopies: "Số bản cần in",
  reprintReason: "Lý do in lại",
  reprintStuckHint:
    "Lệnh đang bị dừng vẫn sẽ in khi máy in chạy lại. Không cần nữa thì hủy lệnh đó.",
  reprintUnsure:
    "Chưa biết máy in đã nhận chưa. Xem Danh sách in hôm nay trước khi bấm lại, để khỏi in hai lần.",
  reprintPictureGone: "Ảnh này cũ quá, máy đã xóa nên không in lại được.",
  errorPrintConflict: "Lệnh in vừa thay đổi, xem lại rồi bấm lại",
  errorPrintNotFound: "Không tìm thấy lệnh in này",
  printJobsTitle: "Danh sách in hôm nay",
  printJobsEmpty: "Hôm nay chưa in ảnh nào",
  tableKind: "Loại",
  tableCopies: "Số bản",
  tableNote: "Ghi chú",

  checklistTitle: {
    opening: "Checklist mở cửa",
    closing: "Checklist đóng cửa",
  } as const,
  checklistOpeningTodo: (opens: string) =>
    `Chưa làm checklist mở cửa hôm nay. Tiệm mở cửa lúc ${opens}.`,
  checklistClosingDue: (closes: string) =>
    `Đến giờ làm checklist đóng cửa. Tiệm đóng cửa lúc ${closes}.`,
  checklistDone: {
    opening: (time: string, name: string) =>
      `Checklist mở cửa đã xong lúc ${time}, ${name} xác nhận.`,
    closing: (time: string, name: string) =>
      `Checklist đóng cửa đã xong lúc ${time}, ${name} xác nhận.`,
  } as const,
  checklistMachine: "Máy tự kiểm tra",
  checklistPerson: "Nhân viên làm rồi bấm",
  checklistChecking: "Đang kiểm tra, chờ vài giây",
  checklistCheckedAt: (time: string) => `Kiểm tra lúc ${time}, tự kiểm tra lại liên tục`,
  checklistUnreachable:
    "Không kết nối được máy chủ, đang thử lại. Kết quả bên dưới là của lần kiểm tra trước.",
  checklistLeft: (items: number) => `Còn ${items} mục chưa xong`,
  checklistReady: "Mọi mục đã xong, nhập tên rồi bấm nút bên phải",
  checklistName: "Tên người kiểm tra",
  checklistFinish: {
    opening: "Xong, mở cửa",
    closing: "Xong, đóng cửa",
  } as const,
  checklistRestart: "Làm lại từ đầu",
  checklistBack: "Quay lại bảng",
  checklistTick: "Đã làm",
  checklistUndo: "Hoàn tác",
  checklistChanged: "Danh sách vừa thay đổi, xem lại rồi bấm lại",
  checklistNotReady: "Có mục vừa chuyển sang chưa xong, xem lại danh sách",

  checklistState: {
    ok: "Ổn",
    done: "Đã làm",
    waiting: "Đang chờ",
    problem: "Cần xử lý",
    todo: "Chưa làm",
    off: "Chưa nối",
  } as const,
  checklistSkipped: {
    tomorrow: "Để sáng mai",
    cash_only: "Chỉ tiền mặt",
    send_later: "Gửi sau",
    out_of_use: "Hôm nay nghỉ",
  } as const,

  /** Name of each item. A printer or an iPad with a name of its own is called by that name. */
  checklistItem: {
    database: "Database của tiệm",
    disk: "Ổ đĩa của máy chủ",
    internet: "Internet",
    cloud: "Đường gửi lên cloud",
    bank: "Cổng thanh toán",
    photos_sent: "Ảnh hôm qua lên cloud",
    photos_sent_today: "Ảnh hôm nay lên cloud",
    printer: "Máy in",
    ipad: "iPad ở cửa",
    drawer_open: "Đếm két và mở ca",
    test_print: (printer: string) => `In tờ thử ở ${printer}`,
    test_shot: (booth: string) => `Chụp thử ở buồng ${booth}`,
    ticket_sales: "iPad bán vé",
    booth_empty: (booth: string) => `Khách trong buồng ${booth}`,
    orders_waiting: "Đơn chờ thu tiền",
    prints_waiting: "Lệnh in",
    drawer_closed: "Đếm két và đóng ca",
    clean_booth: (booth: string) => `Dọn buồng ${booth}`,
    switch_off: "Tắt đèn và máy in",
  } as const,

  /** What an item that is fine says. */
  checklistOk: {
    database: "Đang chạy",
    disk: (gb: number) => `Còn trống ${gb} GB`,
    internet: "Có mạng",
    cloud: (time: string) => `Trả lời lần cuối lúc ${time}`,
    bank: (time: string) => `Trả lời lần cuối lúc ${time}`,
    photos_sent: "Đã gửi đủ",
    printer: (sheets: number) => `Sẵn sàng, còn ${sheets} tờ giấy`,
    ipad: "Đang chạy",
    drawer_open: (time: string) => `Ca mở lúc ${time}`,
    ticket_sales: "Không có khách đang mua vé",
    booth_empty: "Không còn khách",
    orders_waiting: "Không còn đơn nào chờ",
    prints_waiting: "Không còn lệnh nào chờ",
    drawer_closed: (time: string) => `Ca đóng lúc ${time}`,
  } as const,
  checklistTicked: (time: string) => `Nhân viên bấm lúc ${time}`,
  checklistSkippedBy: (name: string, time: string, note: string | null) =>
    note ? `${name} bấm lúc ${time}. Ghi chú: ${note}` : `${name} bấm lúc ${time}`,

  /** What staff do about their own items. */
  checklistTodo: {
    test_print: "In một tờ thử rồi xem màu và nét. Tờ in đẹp thì bấm Đã làm.",
    test_shot: "Chụp một tấm rồi xem camera, đèn và ảnh trên iPad. Ổn thì bấm Đã làm.",
    clean_booth: "Lau dọn, cất đạo cụ, xem khách có quên đồ không.",
    switch_off: "Tắt sau khi ảnh của khách đã in hết.",
  } as const,

  /** Parts that this shop has not connected. */
  checklistOff: {
    cloud: "Tiệm chưa nối với cloud. Ảnh nằm ở máy của tiệm.",
    photos_sent: "Tiệm chưa nối với cloud. Ảnh nằm ở máy của tiệm.",
    bank: "Tiệm chưa nối với ngân hàng, chỉ nhận tiền mặt.",
    bank_never_used: "Đã nối nhưng chưa tạo mã QR nào, nên chưa kiểm tra được.",
    printer: "Tiệm chưa có máy in nào.",
    prints_waiting: "Tiệm chưa có máy in nào.",
  } as const,

  /** No answer: what is not known, and what to do. */
  checklistNoAnswer: {
    database: "Database không trả lời. Chờ một phút, vẫn đỏ thì báo quản lý ngay.",
    internet:
      "Không có mạng. Xem cục phát wifi và dây mạng. Chưa có mạng thì vẫn mở cửa và bán tiền mặt được.",
    cloud:
      "Chưa liên lạc được với cloud. Có mạng mà vẫn đỏ thì báo quản lý. Ảnh vẫn nằm ở máy của tiệm.",
    bank: "Cổng thanh toán không trả lời, khách có thể không quét mã được. Chờ vài phút, vẫn đỏ thì bán tiền mặt và báo quản lý.",
    photos_sent: "Phần gửi ảnh không trả lời, chưa biết ảnh gửi hết chưa. Chờ một phút, vẫn đỏ thì báo quản lý.",
    printer: "Phần in không trả lời, chưa xem được máy in. Chờ một phút, vẫn đỏ thì báo quản lý.",
    prints_waiting:
      "Phần in không trả lời, chưa biết còn lệnh in nào không. Chờ một phút, vẫn đỏ thì báo quản lý.",
    other: "Chưa kiểm tra được. Chờ một phút, vẫn đỏ thì báo quản lý.",
  } as const,

  /** What is wrong or still going on, and what staff do about it. */
  checklistReason: {
    low_disk: (gb: number) => `Chỉ còn trống ${gb} GB, ảnh mới có thể không lưu được. Báo quản lý.`,
    photos_waiting: (visits: number) =>
      `Còn ảnh của ${visits} lượt khách đang gửi. Gửi xong thì mục này tự xanh.`,
    photos_stopped: (visits: number) =>
      `Còn ảnh của ${visits} lượt khách chưa gửi được vì không liên lạc được với cloud. Có mạng lại thì ảnh tự gửi tiếp.`,
    photos_failed: (visits: number) =>
      `Ảnh của ${visits} lượt khách gửi mãi không được. Báo quản lý. Ảnh vẫn nằm ở máy của tiệm.`,
    booth_sending:
      "Buồng đang chuyển ảnh sang máy chủ. Chờ vài phút vẫn chưa xanh thì xem app ở buồng còn mở không.",
    printer_offline: "Máy in mất kết nối. Xem máy in đã bật chưa và còn nối với máy tính không.",
    printer_stopped: "Máy in đang dừng. Khung Máy in trên bảng ghi lý do và cách xử lý.",
    paper_low: (sheets: number) =>
      `Còn ${sheets} tờ giấy. Cho thêm giấy vào khay rồi bấm Đã nạp giấy.`,
    ipad_offline: "iPad mất kết nối. Xem iPad đã bật chưa, còn pin và có wifi không.",
    shift_not_open: "Đếm tiền trong két rồi bấm Mở ca.",
    shift_left_open: (time: string) =>
      `Ca mở lúc ${time} hôm trước chưa đóng. Đếm két rồi đóng ca đó, sau đó mở ca mới.`,
    shift_not_counted: "Hôm nay chưa có ca nào. Mở ca, đếm tiền trong két rồi đóng ca.",
    shift_still_open: "Đếm tiền trong két rồi bấm Đóng ca.",
    customer_buying: (ipads: number) =>
      `Có khách đang mua vé trên ${ipads} iPad. Khách mua xong hoặc rời đi thì mục này tự xanh.`,
    customer_in_booth: (time: string) =>
      `Khách vào lúc ${time}. Khách ra thì mục này tự xanh.`,
    orders_waiting: (orders: number) =>
      `Còn ${orders} đơn chờ tiền. Thu tiền hoặc hủy từng đơn trên bảng.`,
    prints_waiting: (jobs: number) => `Còn ${jobs} lệnh in chưa xong. In xong thì mục này tự xanh.`,
    print_stuck: (jobs: number) =>
      `Có ${jobs} lệnh in bị dừng. Cột Cần xử lý trên bảng ghi lý do và cách xử lý.`,
  } as const,

  checklistSkip: {
    tomorrow: "Để sáng mai",
    cash_only: "Vẫn mở cửa, bán tiền mặt",
    send_later: "Gửi sau",
    out_of_use: "Hôm nay nghỉ",
  } as const,
  checklistSkipTitle: (choice: string, item: string) => `${item}: ${choice.toLowerCase()}`,
  checklistSkipHint: {
    tomorrow:
      "Ảnh nằm ở máy của tiệm và tự gửi tiếp khi có mạng. Sáng mai checklist mở cửa kiểm tra lại.",
    cash_only: "Khách trả tiền mặt ở quầy cho tới khi có mạng lại. Ảnh cũng tự gửi khi có mạng.",
    send_later: "Ảnh nằm ở máy của tiệm và tự gửi tiếp khi có mạng.",
    out_of_use: "Tiệm vẫn mở cửa với những buồng và máy còn lại.",
  } as const,
  checklistSkipReport: "Tên của bạn và mục này được báo cho quản lý khu vực và chủ tiệm.",
  checklistSkipNote: "Ghi chú (không bắt buộc)",
  checklistSkipBanner: (list: string, name: string, choice: string, item: string) =>
    `${list}: ${name} bấm ${choice} ở mục ${item}, đã báo quản lý khu vực và chủ tiệm`,

  keypadClear: "Xóa hết",
  keypadDelete: "Xóa",
} as const;