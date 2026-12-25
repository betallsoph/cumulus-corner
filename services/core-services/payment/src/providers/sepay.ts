import { createHmac } from "node:crypto";
import type { Transfer } from "../bank.ts";
import { addMs, minutes, shopClockText } from "../time.ts";
import { vietQr, type BankAccount } from "../vietqr.ts";
import { BadReport, BadSignature, ProviderDown, type Provider } from "./provider.ts";
import { callJson, isFields, parseReport, sameText, shopTime, told, wholeVnd, type Fields } from "./read.ts";

export interface SepayKeys {
  /** Signs the reports. */
  webhookSecret: string;
  /** Lets us read the list of transactions. */
  apiToken: string;
}

export interface SepayOptions {
  /** The account SePay watches. */
  account: BankAccount;
  timeoutMs: number;
  /** Tests point this at a fake SePay. */
  baseUrl?: string;
}

const MOST_PAGES = 5;

export const signSepay = (secret: string, timestamp: string, body: string | Buffer) =>
  `sha256=${createHmac("sha256", secret).update(`${timestamp}.`).update(body).digest("hex")}`;

/** https://developer.sepay.vn/en/sepay-webhooks, read on 25/12/2026. */
export function sepayProvider(keys: SepayKeys, options: SepayOptions): Provider {
  const base = options.baseUrl ?? "https://userapi.sepay.vn";

  /** One page of the money that came in since then. */
  async function list(since: Date, page: number, perPage: number): Promise<Fields & { data: unknown[] }> {
    const url = new URL("/v2/transactions", base);
    url.search = new URLSearchParams({
      transfer_type: "in",
      // One minute of room for clocks that do not agree.
      transaction_date_from: shopClockText(addMs(since, -minutes(1))),
      per_page: String(perPage),
      page: String(page),
    }).toString();
    const answer = await callJson(url, { headers: { authorization: `Bearer ${keys.apiToken}` } }, options.timeoutMs);
    if (!Array.isArray(answer.data)) throw new ProviderDown("SePay answered without a list");
    return { ...answer, data: answer.data };
  }

  return {
    name: "sepay",

    /** SePay only watches the account, so we draw the code ourselves and nothing can be down. */
    async makeQr({ code, amountVnd }) {
      const note = `${code} Cumulus`;
      return { payload: vietQr(options.account, amountVnd, note), note, providerOrder: null, providerId: null };
    },

    read(headers, body) {
      const timestamp = String(headers["x-sepay-timestamp"] ?? "");
      const given = String(headers["x-sepay-signature"] ?? "");
      if (!sameText(given, signSepay(keys.webhookSecret, timestamp, body))) throw new BadSignature();
      // The age of a report is not checked: one that was kept while the shop was offline is still
      // true, and one that is sent again has the same id and does not count twice.
      const report = parseReport(body);
      if (report.transferType !== "in") return [];
      const id = told(report.id);
      if (!id) throw new BadReport("id is required");
      return [
        {
          ref: id,
          amountVnd: wholeVnd(report.transferAmount),
          note: told(report.content) ?? told(report.description) ?? "",
          paidAt: shopTime(report.transactionDate),
          accountNumber: told(report.accountNumber),
          bankRef: told(report.referenceCode),
        },
      ];
    },

    // SePay sends a report again unless the answer is exactly this.
    answer: () => ({ success: true }),

    async reach() {
      await list(new Date(), 1, 1);
      return true;
    },

    async ask(open) {
      const since = new Date(Math.min(...open.map((r) => r.createdAt.getTime())));
      const found: Transfer[] = [];
      for (let page = 1; page <= MOST_PAGES; page++) {
        const answer = await list(since, page, 100);
        for (const row of answer.data) {
          if (!isFields(row) || row.transfer_type !== "in" || !(Number(row.amount_in) > 0)) continue;
          found.push({
            // The list has its own ids, different from the ones in the reports.
            ref: `list:${String(row.id)}`,
            channel: "sepay-list",
            amountVnd: wholeVnd(row.amount_in),
            note: told(row.transaction_content) ?? "",
            paidAt: shopTime(row.transaction_date),
            accountNumber: told(row.account_number),
            bankRef: told(row.reference_number),
          });
        }
        const pages = isFields(answer.meta) && isFields(answer.meta.pagination) ? answer.meta.pagination : {};
        if (pages.has_more !== true) break;
      }
      return found;
    },
  };
}
