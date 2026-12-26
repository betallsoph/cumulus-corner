import { createHmac } from "node:crypto";
import type { Transfer } from "../bank.ts";
import { BadReport, BadSignature, ProviderDown, type Provider } from "./provider.ts";
import { callJson, isFields, parseReport, sameText, shopTime, told, wholeVnd, type Fields } from "./read.ts";

export interface PayosKeys {
  clientId: string;
  apiKey: string;
  checksumKey: string;
}

export interface PayosOptions {
  /** payOS wants two web addresses to send a browser to. The iPad never opens them. */
  returnUrl: string;
  timeoutMs: number;
  /** Tests point this at a fake payOS. */
  baseUrl?: string;
}

/** payOS cuts or refuses longer notes when the bank account is not linked through payOS. */
export const PAYOS_NOTE_LENGTH = 9;

const asText = (v: unknown) =>
  v === null || v === undefined || v === "null" || v === "undefined" ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);

/** "amount=3000&orderCode=123", keys in alphabetical order, signed with the checksum key. */
export function signPayos(checksumKey: string, data: Fields): string {
  const text = Object.keys(data).sort().map((key) => `${key}=${asText(data[key])}`).join("&");
  return createHmac("sha256", checksumKey).update(text).digest("hex");
}

/** https://payos.vn/docs/api/, read on 25/12/2026. */
export function payosProvider(keys: PayosKeys, options: PayosOptions): Provider {
  const base = options.baseUrl ?? "https://api-merchant.payos.vn";
  const headers = { "x-client-id": keys.clientId, "x-api-key": keys.apiKey, "content-type": "application/json" };

  async function call(path: string, body?: Fields): Promise<Fields> {
    const init = body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers };
    const answer = await callJson(new URL(path, base), init, options.timeoutMs);
    if (answer.code !== "00" || !isFields(answer.data)) throw new ProviderDown(`payOS said no: code ${String(answer.code)}`);
    return answer.data;
  }

  async function paidOn(linkId: string): Promise<Transfer[]> {
    const data = await call(`/v2/payment-requests/${encodeURIComponent(linkId)}`);
    if (!Array.isArray(data.transactions)) throw new ProviderDown("payOS answered without transactions");
    return data.transactions.filter(isFields).map((row) => transfer(linkId, { ...row, orderCode: data.orderCode }));
  }

  return {
    name: "payos",

    async makeQr({ code, amountVnd, number, keepUntil }) {
      const signed = {
        orderCode: number,
        amount: amountVnd,
        // The dash takes a place and many banks drop it anyway.
        description: code.replaceAll("-", ""),
        returnUrl: options.returnUrl,
        cancelUrl: options.returnUrl,
      };
      const data = await call("/v2/payment-requests", {
        ...signed,
        // payOS closes the code when the order stops waiting.
        expiredAt: Math.floor(keepUntil.getTime() / 1000),
        signature: signPayos(keys.checksumKey, signed),
      });
      if (data.orderCode !== number || data.amount !== amountVnd || !told(data.qrCode) || !told(data.paymentLinkId)) {
        throw new ProviderDown("payOS answered with another order or without a QR code");
      }
      return {
        payload: String(data.qrCode),
        note: told(data.description) ?? signed.description,
        providerOrder: number,
        providerId: String(data.paymentLinkId),
      };
    },

    read(_headers, body) {
      const { data, signature } = parseReport(body);
      if (!isFields(data) || !sameText(String(signature ?? ""), signPayos(keys.checksumKey, data))) throw new BadSignature();
      // payOS sends its own example, properly signed, when the address is registered. It is not money.
      if (data.orderCode === 123 && data.reference === "TF230204212323") return [];
      if (data.code !== "00") return [];
      return [transfer(String(data.paymentLinkId), data)];
    },

    answer: () => ({ success: true }),

    async reach(lastId) {
      if (!lastId) return false;
      await call(`/v2/payment-requests/${encodeURIComponent(lastId)}`);
      return true;
    },

    async ask(open) {
      const answers = await Promise.allSettled(
        open.flatMap(({ providerId }) => (providerId ? [paidOn(providerId)] : [])),
      );
      const found = answers.flatMap((a) => (a.status === "fulfilled" ? a.value : []));
      // One code that cannot be read must not hide the money on the others.
      const failed = answers.find((a) => a.status === "rejected");
      if (failed && found.length === 0) throw failed.reason;
      return found;
    },
  };
}

/** The report and the answer to our question name a transfer the same way, so it counts once. */
function transfer(linkId: string, row: Fields): Transfer {
  const bankRef = told(row.reference);
  if (!bankRef) throw new BadReport("reference is required");
  return {
    ref: `${linkId}:${bankRef}`,
    amountVnd: wholeVnd(row.amount),
    note: told(row.description) ?? "",
    paidAt: shopTime(row.transactionDateTime),
    providerOrder: Number.isSafeInteger(row.orderCode) ? (row.orderCode as number) : null,
    accountNumber: told(row.accountNumber),
    bankRef,
  };
}
