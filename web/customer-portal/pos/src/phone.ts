/** Keypad allows at most 10 digits */
export const MAX_PHONE_DIGITS = 10;

const VALID_MOBILE = /^0[35789]\d{8}$/;

/** Keep digits only, cap at 10 (keypad input) */
export function limitPhoneDigits(input: string): string {
  return input.replace(/\D/g, "").slice(0, MAX_PHONE_DIGITS);
}

/** VN mobile: 10 digits, starts with 0, second digit 3/5/7/8/9 */
export function isValidVnMobile(digits: string): boolean {
  return VALID_MOBILE.test(limitPhoneDigits(digits));
}

/** For server / Zalo: 0912345678 → 84912345678 */
export function toZaloFormat(digits: string): string {
  const d = limitPhoneDigits(digits);
  if (!d.startsWith("0")) return d;
  return `84${d.slice(1)}`;
}