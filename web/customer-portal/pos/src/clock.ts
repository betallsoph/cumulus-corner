// Giờ máy chủ: lệch so với đồng hồ iPad (mục 8.6 kế hoạch).

let offsetMs = 0;

/** Cập nhật lệch từ serverTime (ISO) và thời điểm client lúc nhận */
export function syncServerTime(serverTimeIso: string, clientMs: number = Date.now()): void {
  offsetMs = new Date(serverTimeIso).getTime() - clientMs;
}

/** Giờ hiện tại đã chỉnh theo máy chủ */
export function now(): Date {
  return new Date(Date.now() + offsetMs);
}

/** Độ lệch hiện tại (ms), dùng kiểm thử */
export function getOffsetMs(): number {
  return offsetMs;
}

/** Xóa lệch, dùng kiểm thử */
export function resetClock(): void {
  offsetMs = 0;
}