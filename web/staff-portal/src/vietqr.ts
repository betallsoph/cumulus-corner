/** The bank numbers customers meet most. A bank that is missing here shows as its number. */
const BANKS: Record<string, string> = {
  "970403": "Sacombank",
  "970405": "Agribank",
  "970407": "Techcombank",
  "970415": "VietinBank",
  "970416": "ACB",
  "970418": "BIDV",
  "970422": "MB Bank",
  "970423": "TPBank",
  "970426": "MSB",
  "970431": "Eximbank",
  "970432": "VPBank",
  "970436": "Vietcombank",
  "970437": "HDBank",
  "970440": "SeABank",
  "970441": "VIB",
  "970443": "SHB",
  "970448": "OCB",
  "970449": "LPBank",
};

/** Splits "id, length, value" fields. A text cut short or not made this way gives null. */
function fields(text: string): Map<string, string> | null {
  const found = new Map<string, string>();
  for (let i = 0; i < text.length; ) {
    const id = text.slice(i, i + 2);
    const length = Number(text.slice(i + 2, i + 4));
    const value = text.slice(i + 4, i + 4 + length);
    if (!/^\d\d$/.test(id) || !length || value.length !== length) return null;
    found.set(id, value);
    i += 4 + length;
  }
  return found;
}

/** The account a VietQR text pays into, so staff and customer can compare it with the bank app. */
export function vietQrAccount(payload: string): { bank: string; number: string } | null {
  const transfer = fields(fields(payload)?.get("38") ?? "");
  const account = fields(transfer?.get("01") ?? "");
  const bin = account?.get("00");
  const number = account?.get("01");
  return bin && number ? { bank: BANKS[bin] ?? bin, number } : null;
}
