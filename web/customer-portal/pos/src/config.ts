// Mọi con số tạm của trang mua vé. PO chỉnh tại đây.

/** docx 13.2: 60 tới 90 giây, chưa chốt con số */
export const idleTimeoutSec = 75;

/** đề xuất, chưa chốt */
export const idleWarnSec = 15;

/** docx 13.2: khoảng 30 giây */
export const doneReturnSec = 30;

/** đề xuất, chưa chốt */
export const cashReturnSec = 30;

/** đề xuất, chưa chốt */
export const counterReturnSec = 45;

/** đề xuất, chưa chốt */
export const qrExpiredReturnSec = 60;

/** docx 13.5: ví dụ vài giây một lần */
export const heartbeatSec = 5;

/** đề xuất, chưa chốt; chỉ khi kênh báo liền tay bị đứt */
export const statusPollSec = 20;

/** đề xuất, chưa chốt; chỉ khi kênh báo liền tay bị đứt */
export const orderPollSec = 3;

/** đề xuất, chưa chốt: 3 lần gọi liền nhau lỗi mạng */
export const hubLostAfterFails = 3;

/** đề xuất, chưa chốt */
export const hubLostOnPaymentGraceSec = 60;

/** đề xuất, chưa chốt */
export const pausedRetrySec = 5;

/** đề xuất, chưa chốt: kênh im quá lâu thì nối lại */
export const streamSilenceSec = 35;

/** đề xuất, chưa chốt; số người tối đa mỗi gói còn mở */
export const defaultMaxPeople = 8;

/** đề xuất, chưa chốt */
export const slideSec = 6;

/** đề xuất, chưa chốt */
export const catalogRefreshMin = 10;