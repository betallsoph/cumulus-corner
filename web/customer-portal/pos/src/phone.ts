/** Bàn phím số chỉ cho tối đa 10 chữ số */
export const MAX_PHONE_DIGITS = 10;

const VALID_MOBILE = /^0[35789]\d{8}$/;

/** Giữ chữ số, cắt ở 10 số (dùng khi gõ bàn phím số) */
export function limitPhoneDigits(input: string): string {
  return input.replace(/\D/g, "").slice(0, MAX_PHONE_DIGITS);
}

/** Di động VN: 10 số, bắt đầu 0, số thứ hai 3/5/7/8/9 */
export function isValidVnMobile(digits: string): boolean {
  return VALID_MOBILE.test(limitPhoneDigits(digits));
}

/** Gửi máy chủ / Zalo: 0912345678 thành 84912345678 */
export function toZaloFormat(digits: string): string {
  const d = limitPhoneDigits(digits);
  if (!d.startsWith("0")) return d;
  return `84${d.slice(1)}`;
}