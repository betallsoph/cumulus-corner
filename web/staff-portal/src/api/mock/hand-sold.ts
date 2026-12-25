import type { Catalog, RepeatOffer } from "../types.ts";
import { ApiError } from "../errors.ts";

/** The one old ticket code the mock knows, the same as on the ticket page. */
export const MOCK_USED_CODE = "246810";
/** The mock customer pays a hand-sold transfer after this long. */
export const mockTransferPaidMs = 10_000;
const WRONG_LIMIT = 5;
const LOCK_MS = 5 * 60 * 1000;

const field = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;

/**
 * Built like a real VietQR text, for an account that does not exist and with a wrong checksum, so no
 * bank app takes it.
 */
export function mockVietQr(amountVnd: number, note: string): string {
  const account = field("00", "970422") + field("01", "0000000000");
  return [
    field("00", "01"),
    field("01", "12"),
    field("38", field("00", "A000000727") + field("01", account) + field("02", "QRIBFTTA")),
    field("53", "704"),
    field("54", String(amountVnd)),
    field("58", "VN"),
    field("62", field("08", note)),
    field("63", "0000"),
  ].join("");
}

/** The discount for another round the same day. `spent` says whether the order holding it took money. */
export function createMockRepeat(catalog: Catalog, now: () => number, spent: () => boolean) {
  let wrong = 0;
  let lockedUntil = 0;

  const check = (code: string) => {
    if (now() < lockedUntil) throw new ApiError("network", undefined, "too_many_attempts");
    if (code === MOCK_USED_CODE && !spent()) {
      wrong = 0;
      return;
    }
    wrong += 1;
    if (wrong < WRONG_LIMIT) throw new ApiError("notFound", undefined, "repeat_code_not_usable");
    wrong = 0;
    lockedUntil = now() + LOCK_MS;
    throw new ApiError("network", undefined, "too_many_attempts");
  };
  const price = (priceVnd: number) =>
    Math.floor((priceVnd * (100 - catalog.repeatPercentOff)) / 100 / 1000) * 1000;

  return {
    check,
    price,
    offer(code: string): RepeatOffer {
      check(code);
      return {
        percentOff: catalog.repeatPercentOff,
        prices: Object.fromEntries(catalog.packages.map((p) => [p.id, price(p.priceVnd)])),
      };
    },
  };
}
