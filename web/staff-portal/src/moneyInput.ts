/** Whole-VND money keypad input (digits only in state). */

export function digitsToVnd(digits: string): number {
  const clean = digits.replace(/\D/g, "");
  if (!clean) return 0;
  const n = Number.parseInt(clean, 10);
  return Number.isFinite(n) ? n : 0;
}

export function appendMoneyDigit(digits: string, digit: string): string {
  if (!/^\d$/.test(digit)) return digits;
  if (digits.length >= 12) return digits;
  if (digits === "0") return digit;
  return digits + digit;
}

export function deleteMoneyDigit(digits: string): string {
  return digits.slice(0, -1);
}

export function clearMoneyDigits(): string {
  return "";
}

/** Vietnamese grouping with trailing đ (display only). */
export function formatVndDigits(digits: string): string {
  const vnd = digitsToVnd(digits);
  const abs = Math.round(Math.abs(vnd));
  const body = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = vnd < 0 ? "-" : "";
  return `${sign}${body}đ`;
}