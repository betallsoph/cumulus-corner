import { createHmac, timingSafeEqual } from "node:crypto";
import type { Transfer } from "../bank.ts";
import { BadReport, BadSignature, type Provider } from "./provider.ts";

export const FAKE_SIGNATURE_HEADER = "x-fake-bank-signature";

export const signFake = (secret: string, body: string | Buffer) =>
  createHmac("sha256", secret).update(body).digest("hex");

/** Stands in for payOS, SePay or Casso until one is chosen. Only for development and tests. */
export function fakeProvider(secret: string): Provider {
  return {
    name: "fake",
    read(headers, body) {
      const given = Buffer.from(String(headers[FAKE_SIGNATURE_HEADER] ?? ""));
      const expected = Buffer.from(signFake(secret, body));
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new BadSignature();
      let report: unknown;
      try {
        report = JSON.parse(body.toString("utf8"));
      } catch {
        throw new BadReport("not JSON");
      }
      const list = (report as { transactions?: unknown } | null)?.transactions;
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
