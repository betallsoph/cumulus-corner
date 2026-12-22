/** Builds the text inside a VietQR code (EMVCo merchant QR, NAPAS account transfer). */

export interface BankAccount {
  /** 6-digit NAPAS bank id, e.g. "970422". */
  bin: string;
  accountNumber: string;
}

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC-16/CCITT-FALSE, as EMVCo requires. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(text, "utf8")) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** `note` must be plain ASCII and at most 25 characters: some bank apps drop anything else. */
export function vietQr(account: BankAccount, amountVnd: number, note: string): string {
  if (!/^[A-Za-z0-9 .-]{1,25}$/.test(note)) throw new Error("VietQR note must be 1 to 25 plain characters");
  const beneficiary = field("00", account.bin) + field("01", account.accountNumber);
  const body =
    field("00", "01") +
    field("01", "12") +
    field("38", field("00", "A000000727") + field("01", beneficiary) + field("02", "QRIBFTTA")) +
    field("53", "704") +
    field("54", String(amountVnd)) +
    field("58", "VN") +
    field("62", field("08", note)) +
    "6304";
  return body + crc16(body);
}
