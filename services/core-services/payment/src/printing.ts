import type { Settings } from "./settings.ts";

export async function askService(url: string, limitMs: number, headers: Record<string, string> = {}): Promise<Response> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(limitMs) });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res;
}

/** Asks `print-worker` with the same headers the gateway sends for the staff board. */
export async function askPrint<T>({ services, shop }: Settings, path: string, limitMs: number): Promise<T> {
  const headers = { "x-device-id": "payment", "x-device-kind": "staff-pc", "x-shop-id": shop.code };
  return (await (await askService(services.print + path, limitMs, headers)).json()) as T;
}
