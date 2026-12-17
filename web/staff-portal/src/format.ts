import { copy } from "./copy.ts";

const VN_TZ = "Asia/Ho_Chi_Minh";

export function money(vnd: number): string {
  const abs = Math.round(Math.abs(vnd));
  const body = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = vnd < 0 ? "-" : "";
  return `${sign}${body}đ`;
}

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    timeZone: VN_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function clockTimeSeconds(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    timeZone: VN_TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function waitedFor(fromIso: string, nowMs: number): string {
  const deltaMin = Math.max(0, Math.floor((nowMs - new Date(fromIso).getTime()) / 60_000));
  if (deltaMin < 1) return copy.timeJustNow;
  if (deltaMin < 60) return copy.timeMinutes(deltaMin);
  const h = Math.floor(deltaMin / 60);
  const m = deltaMin % 60;
  if (m === 0) return copy.timeHours(h);
  return copy.timeHoursMinutes(h, m);
}

export function pinGrouped(pin: string): string {
  const p = pin.replace(/\D/g, "").slice(0, 6);
  if (p.length <= 3) return p;
  return `${p.slice(0, 3)} ${p.slice(3)}`;
}

export function paymentReceivedVnd(order: { payments: { amountVnd: number }[] }): number | null {
  if (order.payments.length === 0) return null;
  return order.payments.reduce((sum, p) => sum + p.amountVnd, 0);
}