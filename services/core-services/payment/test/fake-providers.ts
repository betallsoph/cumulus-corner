/** Stand-ins for payOS and SePay on real local ports, shaped after their documents of 25/12/2026. */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { TestContext } from "node:test";
import { payosProvider, signPayos, type PayosKeys } from "../src/providers/payos.ts";
import { sepayProvider, signSepay, type SepayKeys } from "../src/providers/sepay.ts";
import { shopClockText } from "../src/time.ts";
import type { World } from "./helpers.ts";

export const PAYOS_KEYS: PayosKeys = { clientId: "client-1", apiKey: "api-key-1", checksumKey: "checksum-1" };
export const SEPAY_KEYS: SepayKeys = { webhookSecret: "webhook-secret-1", apiToken: "token-1" };
export const SHOP_ACCOUNT = { bin: "970422", accountNumber: "0123456789" };
const TIMEOUT_MS = 300;

async function serve(t: TestContext, answer: (req: IncomingMessage, body: string, res: ServerResponse) => void) {
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    answer(req, body, res);
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const json = (res: ServerResponse, status: number, body: unknown) =>
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

interface Link {
  orderCode: number;
  amount: number;
  description: string;
  expiredAt: number;
  id: string;
  transactions: Record<string, unknown>[];
}

export type Trouble = "none" | "error" | "silent" | "refuses" | "wrong amount";

export async function fakePayos(t: TestContext) {
  const links: Link[] = [];
  const state = { trouble: "none" as Trouble, created: 0, asked: 0 };
  const baseUrl = await serve(t, (req, body, res) => {
    if (req.headers["x-client-id"] !== PAYOS_KEYS.clientId || req.headers["x-api-key"] !== PAYOS_KEYS.apiKey) {
      return json(res, 401, { code: "401", desc: "Unauthorized" });
    }
    if (req.method === "POST") state.created++;
    else state.asked++;
    if (state.trouble === "silent") return;
    if (state.trouble === "error") return json(res, 500, {});
    if (state.trouble === "refuses") return json(res, 200, { code: "20", desc: "Kênh thanh toán đã tạm dừng", data: null });
    if (req.method === "GET") {
      const link = links.find((l) => req.url === `/v2/payment-requests/${l.id}`);
      if (!link) return json(res, 200, { code: "101", desc: "Mã thanh toán không tồn tại", data: null });
      const { id, orderCode, amount, transactions } = link;
      return json(res, 200, { code: "00", desc: "success", data: { id, orderCode, amount, status: "PENDING", transactions } });
    }
    const { signature, expiredAt, ...signed } = JSON.parse(body);
    const { orderCode, amount, description } = signed;
    if (signature !== signPayos(PAYOS_KEYS.checksumKey, signed)) return json(res, 200, { code: "201", desc: "signature" });
    if (description.length > 9 || links.some((l) => l.orderCode === orderCode)) return json(res, 200, { code: "231", desc: "no" });
    const link = { orderCode, amount, description, expiredAt, id: `link${links.length + 1}`, transactions: [] };
    links.push(link);
    json(res, 200, {
      code: "00",
      desc: "success",
      data: {
        ...SHOP_ACCOUNT, orderCode, description, paymentLinkId: link.id, status: "PENDING", currency: "VND",
        amount: state.trouble === "wrong amount" ? amount + 1 : amount,
        qrCode: `PAYOS-QR-${orderCode}`,
      },
    });
  });
  return {
    state,
    links,
    provider: payosProvider(PAYOS_KEYS, { baseUrl, returnUrl: "https://example.test/", timeoutMs: TIMEOUT_MS }),
    /** The customer pays: payOS knows it, and its report is returned but not sent yet. */
    pay(w: World, link: Link, bankRef: string, over: Record<string, unknown> = {}) {
      const row = {
        amount: link.amount, description: `MBVCB ${link.description}`, accountNumber: SHOP_ACCOUNT.accountNumber,
        reference: bankRef, transactionDateTime: shopClockText(w.now()), virtualAccountNumber: "", ...over,
      };
      link.transactions.push(row);
      return payosReport({
        orderCode: link.orderCode, paymentLinkId: link.id, currency: "VND", code: "00", desc: "Thành công",
        counterAccountName: null, ...row,
      });
    },
  };
}

export function payosReport(data: Record<string, unknown>) {
  const signature = signPayos(PAYOS_KEYS.checksumKey, data);
  return { url: "/webhooks/payos", headers: {}, body: JSON.stringify({ code: "00", desc: "success", success: true, data, signature }) };
}

export async function fakeSepay(t: TestContext) {
  const rows: Record<string, unknown>[] = [];
  const asked: URLSearchParams[] = [];
  const baseUrl = await serve(t, (req, _body, res) => {
    if (req.headers.authorization !== `Bearer ${SEPAY_KEYS.apiToken}`) return json(res, 401, {});
    const { searchParams } = new URL(req.url!, "http://sepay");
    asked.push(searchParams);
    const [page, size] = [Number(searchParams.get("page")), 2];
    const list = rows.filter((r) => String(r.transaction_date) >= searchParams.get("transaction_date_from")!);
    json(res, 200, {
      status: "success",
      data: list.slice((page - 1) * size, page * size),
      meta: { pagination: { total: list.length, per_page: size, current_page: page, has_more: page * size < list.length } },
    });
  });
  let ids = 90_000;
  return {
    rows,
    asked,
    provider: sepayProvider(SEPAY_KEYS, { baseUrl, account: SHOP_ACCOUNT, timeoutMs: TIMEOUT_MS }),
    /** Money lands on the account: it is in SePay's list, and the report is returned but not sent yet. */
    pay(w: World, amount: number, content: string, bankRef: string, over: Record<string, unknown> = {}) {
      const id = ++ids;
      const at = shopClockText(w.now());
      // Newest first, as SePay lists them.
      rows.unshift({
        id: `00000000-0000-4000-8000-${id}`, transaction_date: at, account_number: SHOP_ACCOUNT.accountNumber, va: "",
        transfer_type: "in", amount_in: amount, amount_out: 0, transaction_content: content, reference_number: bankRef, code: null,
      });
      return sepayReport(w, {
        id, gateway: "MBBank", transactionDate: at, accountNumber: SHOP_ACCOUNT.accountNumber, subAccount: null, code: null,
        content, transferType: "in", description: `BankAPINotify ${content}`, transferAmount: amount, accumulated: 0,
        referenceCode: bankRef, ...over,
      });
    },
  };
}

export function sepayReport(w: World, report: Record<string, unknown>) {
  const body = JSON.stringify(report);
  const timestamp = String(Math.floor(w.now().getTime() / 1000));
  return {
    url: "/webhooks/sepay",
    headers: { "x-sepay-timestamp": timestamp, "x-sepay-signature": signSepay(SEPAY_KEYS.webhookSecret, timestamp, body) },
    body,
  };
}

export type Report = ReturnType<typeof payosReport>;

/** Delivers a report to the service, the way the provider does. */
export async function deliver(w: World, report: Report) {
  const res = await w.app.webhooks.inject({
    method: "POST",
    url: report.url,
    headers: { "content-type": "application/json", ...report.headers },
    payload: report.body,
  });
  return { status: res.statusCode, text: res.body };
}
