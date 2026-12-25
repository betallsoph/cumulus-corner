import { createHash, timingSafeEqual } from "node:crypto";

/** 16 random bytes from the booth, base64url. */
const CODE = /^[A-Za-z0-9_-]{22}$/;
const SHOP_KEY = /^ccs_[A-Za-z0-9_-]{43}$/;

export const isCode = (text: string) => CODE.test(text);
export const isShopKey = (text: string) => SHOP_KEY.test(text);

/** Codes and keys are random and long, so a plain SHA-256 cannot be turned back by trying them out. */
export const sha256 = (text: string) => createHash("sha256").update(text).digest();

/** The shop whose key this is. Compares with every shop, in the same time whether or not one fits. */
export function shopOfKey(key: string, shops: { code: string; key_hash: Buffer }[]): string | null {
  const hash = sha256(key);
  let found: string | null = null;
  for (const shop of shops) if (timingSafeEqual(shop.key_hash, hash)) found = shop.code;
  return found;
}
