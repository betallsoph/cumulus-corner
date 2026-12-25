import { createHmac } from "node:crypto";
import type { Transfer } from "../bank.ts";
import { vietQr, type BankAccount } from "../vietqr.ts";
import { BadReport, BadSignature, type Provider } from "./provider.ts";
import { parseReport, sameText } from "./read.ts";

export const FAKE_SIGNATURE_HEADER = "x-fake-bank-signature";

export const signFake = (secret: string, body: string | Buffer) =>
  createHmac("sha256", secret).update(body).digest("hex");

/** Stands in for payOS and SePay where nobody has an account. Only for development and tests. */
export function fakeProvider(secret: string, account: BankAccount): Provider {
  return {
    name: "fake",
    async makeQr({ code, amountVnd }) {
      const note = `${code} Cumulus`;
      return { payload: vietQr(account, amountVnd, note), note, providerOrder: null, providerId: null };
    },
    answer: (stored) => stored,
    reach: async () => true,
    read(headers, body) {
      if (!sameText(String(headers[FAKE_SIGNATURE_HEADER] ?? ""), signFake(secret, body))) throw new BadSignature();
      const list = parseReport(body).transactions;
      if (!Array.isArray(list)) throw new BadReport("transactions must be a list");
      return list.map(readOne);
    },
  };
}

function readOne(row: unknown): Transfer {
  const t = (row ?? {}) as Record<string, unknown>;
  const paidAt = new Date(String(t.at));
  if (typeof t.id !== "string" || t.id === "") throw new BadReport("id is required");
  if (!Number.isSafeInteger(t.amountVnd) || (t.amountVnd as number) <= 0) throw new BadReport("amountVnd must be whole VND");
  if (typeof t.note !== "string") throw new BadReport("note must be text");
  if (Number.isNaN(paidAt.getTime())) throw new BadReport("at must be a time");
  return { ref: t.id, amountVnd: t.amountVnd as number, note: t.note, paidAt };
}
