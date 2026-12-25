// Customer-visible strings on the page, Vietnamese and English (plan §11).

export type Lang = "vi" | "en";

const vi = {
  shopName: "Cumulus Corner",
  "idle.startVi": "Tiếng Việt · Chạm để bắt đầu",
  "idle.startEn": "English · Touch to start",
  "idle.queue": "Đang chờ: {n} nhóm, khoảng {m} phút",
  "idle.queueOne": "Đang chờ: 1 nhóm, khoảng {m} phút",
  "idle.queueEmpty": "Không phải chờ, vào chụp liền",
  "lang.switch": "English",
  "steps.package": "Chọn gói",
  "steps.info": "Zalo",
  "steps.pay": "Thanh toán",
  "common.back": "Quay lại",
  "common.next": "Tiếp tục",
  "common.done": "Xong",
  "common.autoReturn": "Tự về màn chờ sau {s} giây",
  "common.codeLabel": "Mã đơn",
  money: "{n}đ",
  "pkg.title": "Chọn gói chụp",
  "pkg.minutes": "{t} phút trong buồng",
  "pkg.prints.strip": "{n} dải ảnh",
  "pkg.prints.large": "{n} tấm ảnh lớn",
  "pkg.minutesShort": "{t} phút",
  "pkg.tapForDetail": "Chạm vào một gói để coi gói đó có gì.",
  "pkg.poses": "{n} kiểu chụp",
  "pkg.posesUnlimited": "Chụp không giới hạn kiểu",
  "pkg.highlight": "Gợi ý của tiệm",
  "pkg.selected": "Đang chọn",
  "pkg.people": "Nhóm bạn có mấy người?",
  "pkg.needPeople": "Chọn số người để tiếp tục",
  "repeat.open": "Có mã vé cũ? Giảm\u00a0{n}%",
  "repeat.applied": "Đã giảm {n}% nhờ mã vé cũ",
  "repeat.title": "Nhập mã vé cũ",
  "repeat.body":
    "Bạn vừa chụp hôm nay? Nhập mã 6 số của vé đó, lượt này giảm {n}%. Mỗi vé cũ được giảm một lần.",
  "repeat.checking": "Đang kiểm tra mã",
  "repeat.refused":
    "Mã này không được giảm. Mã phải của vé giá thường, đã chụp hôm nay và chưa dùng để giảm lần nào.",
  "repeat.locked":
    "Nhập sai nhiều lần quá. Bạn chờ 5 phút rồi thử lại, hoặc quay lại mua giá thường.",
  "repeat.network": "Chưa kiểm tra được mã. Bạn nhập lại giúp.",
  "info.title": "Nhận ảnh qua Zalo",
  "info.body":
    "Nhập số điện thoại có Zalo. Tiệm gửi mã vé và ảnh của bạn qua Zalo.",
  "info.invalid":
    "Số chưa đúng. Số di động Việt Nam có 10 số, bắt đầu bằng 0.",
  "info.consent":
    "Tôi đồng ý để Cumulus Corner gửi mã vé và ảnh của tôi qua Zalo tới số này.",
  "info.skip": "Bỏ qua, không dùng Zalo",
  "info.skipNote":
    "Không nhập số thì bạn vẫn tải ảnh được bằng mã QR in trên ảnh.",
  "keypad.delete": "Xóa",
  "keypad.clear": "Xóa hết",
  "pay.title": "Quét mã để trả tiền",
  "pay.creating": "Đang tạo mã thanh toán",
  "pay.createFailed": "Chưa tạo được mã thanh toán.",
  "pay.retry": "Thử lại",
  "pay.summary": "{package} · {people} người",
  "pay.amount": "Số tiền",
  "pay.amountDiscounted": "Số tiền, đã giảm {amount}",
  "pay.note": "Nội dung chuyển khoản",
  "pay.howTo":
    "Mở app ngân hàng, quét mã này. Số tiền và nội dung đã điền sẵn.",
  "pay.timeLeft": "Mã còn dùng được {t}",
  "pay.waiting": "Đang chờ tiền về",
  "pay.cash": "Trả tiền mặt ở quầy",
  "pay.changePackage": "Đổi gói",
  "pay.expiredTitle": "Mã thanh toán đã hết hạn",
  "pay.expiredBody":
    "Nếu bạn đã chuyển khoản, chờ một chút, tiền về là trang tự đổi. Chưa chuyển thì tạo mã mới.",
  "pay.renew": "Tạo mã mới",
  "pay.toStart": "Về màn đầu",
  "pay.bankOffTitle": "Hiện chỉ nhận tiền mặt",
  "pay.bankOffBody":
    "Mạng ngân hàng đang gián đoạn. Mời bạn trả tiền mặt ở quầy.",
  "pay.bankDropBody":
    "Mạng ngân hàng vừa gián đoạn. Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}.",
  "pay.hubLost": "Đang mất kết nối, chờ chút",
  "pay.mockQr": "MÃ THỬ, KHÔNG CHUYỂN TIỀN",
  "done.title": "Xong rồi, cảm ơn bạn",
  "done.queueLabel": "Số thứ tự",
  "done.pinLabel": "Mã vào buồng",
  "done.queueHint": "Chờ TV gọi số {q} rồi vào buồng.",
  "done.pinHint":
    "Nhập mã này trên iPad trong buồng. Mã dùng một lần, hết hạn lúc {time}.",
  "done.photoHint": "Chụp lại màn hình này để khỏi quên mã.",
  "done.zalo": "Mã vé cũng được gửi qua Zalo tới {phone}.",
  "cash.title": "Mời bạn ra quầy trả tiền mặt",
  "cash.body":
    "Đưa mã đơn này cho nhân viên và trả {amount}. Nhân viên sẽ đưa bạn số thứ tự và mã vào buồng.",
  "counter.title": "Mời bạn ra quầy",
  "counter.wrongAmount":
    "Số tiền chuyển chưa khớp với đơn. Nhân viên sẽ xử lý giúp bạn.",
  "counter.late":
    "Tiền về sau khi mã đã hết hạn. Nhân viên sẽ xử lý giúp bạn.",
  "counter.cancelled": "Đơn đã được nhân viên hủy.",
  "paused.title": "Tạm ngưng bán vé ở đây",
  "paused.body": "Mời bạn ra quầy mua vé. Xin lỗi vì bất tiện.",
  "paused.order":
    "Nếu bạn đã chuyển khoản, báo nhân viên mã đơn {code}.",
  "paused.unauthorized":
    "iPad này chưa được cấp quyền. Nhân viên kiểm tra giúp.",
  "idleWarn.title": "Bạn còn đó không?",
  "idleWarn.body": "Tự về màn chờ sau {s} giây.",
  "idleWarn.stay": "Tôi vẫn đang chọn",
  "mock.banner": "Đang chạy thử bằng dữ liệu giả, kịch bản: {name}. Mã vé cũ để thử: {code}",
} as const;

export type Key = keyof typeof vi;

const en: Record<Key, string> = {
  shopName: "Cumulus Corner",
  "idle.startVi": "Tiếng Việt · Chạm để bắt đầu",
  "idle.startEn": "English · Touch to start",
  "idle.queue": "Waiting: {n} groups, about {m} minutes",
  "idle.queueOne": "Waiting: 1 group, about {m} minutes",
  "idle.queueEmpty": "No wait, you can go in right away",
  "lang.switch": "Tiếng Việt",
  "steps.package": "Package",
  "steps.info": "Zalo",
  "steps.pay": "Payment",
  "common.back": "Back",
  "common.next": "Continue",
  "common.done": "Done",
  "common.autoReturn": "Returning to the start in {s} seconds",
  "common.codeLabel": "Order code",
  money: "{n} VND",
  "pkg.title": "Choose a package",
  "pkg.minutes": "{t} minutes in the booth",
  "pkg.prints.strip": "{n} photo strips",
  "pkg.prints.large": "{n} large prints",
  "pkg.minutesShort": "{t} minutes",
  "pkg.tapForDetail": "Touch a package to see what you get.",
  "pkg.poses": "{n} poses",
  "pkg.posesUnlimited": "Unlimited poses",
  "pkg.highlight": "Our pick",
  "pkg.selected": "Selected",
  "pkg.people": "How many people?",
  "pkg.needPeople": "Choose the number of people to continue",
  "repeat.open": "Have an old ticket code? {n}% off",
  "repeat.applied": "{n}% off with your old ticket",
  "repeat.title": "Enter your old ticket code",
  "repeat.body":
    "Took photos here today? Enter the 6-digit code of that ticket and get {n}% off this round. Each old ticket works once.",
  "repeat.checking": "Checking your code",
  "repeat.refused":
    "This code brings no discount. It must come from a full-price ticket used today, and it works only once.",
  "repeat.locked":
    "Too many wrong codes. Please try again in 5 minutes, or go back and pay the regular price.",
  "repeat.network": "We couldn't check your code. Please enter it again.",
  "info.title": "Get your photos on Zalo",
  "info.body":
    "Enter a phone number that uses Zalo. We will send your ticket code and photos there.",
  "info.invalid":
    "This number doesn't look right. Vietnamese mobile numbers have 10 digits and start with 0.",
  "info.consent":
    "I agree that Cumulus Corner may send my ticket code and photos to this number on Zalo.",
  "info.skip": "Skip, I don't use Zalo",
  "info.skipNote":
    "Without a number, you can still download your photos with the QR code printed on them.",
  "keypad.delete": "Delete",
  "keypad.clear": "Clear",
  "pay.title": "Scan to pay",
  "pay.creating": "Creating your payment code",
  "pay.createFailed": "Couldn't create a payment code.",
  "pay.retry": "Try again",
  "pay.summary": "{package} · {people} people",
  "pay.amount": "Amount",
  "pay.amountDiscounted": "Amount, {amount} off",
  "pay.note": "Transfer note",
  "pay.howTo":
    "Open your banking app and scan this code. The amount and note are filled in for you.",
  "pay.timeLeft": "Code valid for {t}",
  "pay.waiting": "Waiting for your payment",
  "pay.cash": "Pay cash at the counter",
  "pay.changePackage": "Change package",
  "pay.expiredTitle": "This payment code has expired",
  "pay.expiredBody":
    "If you already paid, please wait a moment. If not, create a new code.",
  "pay.renew": "New code",
  "pay.toStart": "Back to start",
  "pay.bankOffTitle": "Cash only right now",
  "pay.bankOffBody":
    "Bank payments are unavailable right now. Please pay cash at the counter.",
  "pay.bankDropBody":
    "Bank payments just went down. If you already paid, show this order code to our staff: {code}.",
  "pay.hubLost": "Reconnecting, please wait",
  "pay.mockQr": "TEST CODE, DO NOT PAY",
  "done.title": "All set, thank you",
  "done.queueLabel": "Your number",
  "done.pinLabel": "Booth code",
  "done.queueHint": "Wait for number {q} on the TV, then go to the booth.",
  "done.pinHint":
    "Enter this code on the iPad in the booth. It works once and expires at {time}.",
  "done.photoHint": "Take a photo of this screen so you don't forget the code.",
  "done.zalo": "We also sent the code to {phone} on Zalo.",
  "cash.title": "Please pay cash at the counter",
  "cash.body":
    "Show this order code to our staff and pay {amount}. They will give you your number and booth code.",
  "counter.title": "Please see our staff at the counter",
  "counter.wrongAmount":
    "The amount received doesn't match your order. Our staff will sort it out.",
  "counter.late":
    "Your payment arrived after the code expired. Our staff will sort it out.",
  "counter.cancelled": "Our staff cancelled this order.",
  "paused.title": "Tickets are paused here",
  "paused.body": "Please buy your ticket at the counter. Sorry for the trouble.",
  "paused.order":
    "If you already paid, show this order code to our staff: {code}.",
  "paused.unauthorized": "This iPad is not authorized yet. Staff, please check.",
  "idleWarn.title": "Are you still there?",
  "idleWarn.body": "Returning to the start in {s} seconds.",
  "idleWarn.stay": "I'm still here",
  "mock.banner": "Demo data, scenario: {name}. Old ticket code to try: {code}",
};

export const dict = { vi, en } as const;

const PLACEHOLDER = /\{(\w+)\}/g;

function missingVars(template: string, vars: Record<string, string | number>): string[] {
  const needed = new Set<string>();
  for (const m of template.matchAll(PLACEHOLDER)) needed.add(m[1]);
  return [...needed].filter((k) => !(k in vars));
}

/** Substitute {name} placeholders; missing vars stay literal and log in dev. */
export function t(
  lang: Lang,
  key: Key,
  vars: Record<string, string | number> = {},
): string {
  let s: string = dict[lang][key];
  const missing = missingVars(s, vars);
  if (missing.length > 0 && typeof import.meta !== "undefined" && import.meta.env?.DEV) {
    console.error(`i18n: missing vars {${missing.join(", ")}} for key "${key}" (${lang})`);
  }
  for (const [k, v] of Object.entries(vars)) {
    s = s.replaceAll(`{${k}}`, String(v));
  }
  return s;
}