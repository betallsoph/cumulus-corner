import type { Lang } from "./i18n";

const VN_TZ = "Asia/Ho_Chi_Minh";

/** Money: vi 99.000đ, en 99,000 VND */
export function money(vnd: number, lang: Lang): string {
  const abs = Math.round(Math.abs(vnd));
  if (lang === "vi") {
    const body = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const sign = vnd < 0 ? "-" : "";
    return `${sign}${body}đ`;
  }
  const body = abs.toLocaleString("en-US");
  const sign = vnd < 0 ? "-" : "";
  return `${sign}${body} VND`;
}

/** 24h clock in Vietnam timezone, independent of iPad locale */
export function clockTime(iso: string, lang: Lang): string {
  void lang;
  const d = new Date(iso);
  return d.toLocaleTimeString("en-GB", {
    timeZone: VN_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** Countdown mm:ss; negative shows 00:00 */
export function countdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Phone digits as typed, grouped 4-3-3 */
export function phoneTyping(digits: string): string {
  const d = digits.replace(/\D/g, "");
  if (d.length <= 4) return d;
  if (d.length <= 7) return `${d.slice(0, 4)} ${d.slice(4)}`;
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 10)}`;
}

/** Zalo-style masking: 0912 *** 678 */
export function phoneMasked(e164: string): string {
  const raw = e164.replace(/\D/g, "");
  const local = raw.startsWith("84") && raw.length === 11 ? `0${raw.slice(2)}` : raw;
  if (local.length < 10) return phoneTyping(local);
  return `${local.slice(0, 4)} *** ${local.slice(7, 10)}`;
}

/** Six-digit PIN in pairs: 482 913 */
export function pinGrouped(pin: string): string {
  const p = pin.replace(/\D/g, "").slice(0, 6);
  if (p.length <= 3) return p;
  return `${p.slice(0, 3)} ${p.slice(3)}`;
}