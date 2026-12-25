import { timingSafeEqual } from "node:crypto";
import { BadReport, ProviderDown } from "./provider.ts";

export type Fields = Record<string, unknown>;

export function sameText(given: string, expected: string): boolean {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}

export const isFields = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);

export function parseReport(body: Buffer): Fields {
  let report: unknown;
  try {
    report = JSON.parse(body.toString("utf8"));
  } catch {
    throw new BadReport("not JSON");
  }
  if (!isFields(report)) throw new BadReport("not an object");
  return report;
}

/** Banks send "2026-12-25 14:03:00" and mean Vietnamese time. */
export function shopTime(value: unknown): Date {
  const text = String(value).trim();
  const at = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)
    ? new Date(`${text.replace(" ", "T")}+07:00`)
    : new Date(text);
  if (Number.isNaN(at.getTime())) throw new BadReport("not a time");
  return at;
}

export function wholeVnd(value: unknown): number {
  // SePay's list has sent amounts as text in the past.
  const amount = typeof value === "string" && /^\d+(\.0+)?$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(amount) || (amount as number) <= 0) throw new BadReport("amount must be whole VND");
  return amount as number;
}

/** Empty text and missing values both mean "not told". */
export function told(value: unknown): string | null {
  const text = value === null || value === undefined ? "" : String(value).trim();
  return text === "" ? null : text;
}

/** One call to a provider. Never puts keys or answers into the error, because errors are logged. */
export async function callJson(url: URL, init: RequestInit, timeoutMs: number): Promise<Fields> {
  let status = 0;
  try {
    const res = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
    status = res.status;
    if (res.ok) {
      const answer: unknown = await res.json();
      if (isFields(answer)) return answer;
    }
  } catch (err) {
    const { name, cause } = err as Error & { cause?: { code?: string } };
    throw new ProviderDown(`${url.host} did not answer: ${cause?.code ?? name}`);
  }
  throw new ProviderDown(`${url.host} answered ${status}`);
}
