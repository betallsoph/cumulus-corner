import { randomBytes, randomInt } from "node:crypto";

/** Internal id that cannot be guessed, e.g. "ord_k3J…". */
export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(16).toString("base64url")}`;
}

/** Six random digits; may start with 0. */
export function randomPin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}
