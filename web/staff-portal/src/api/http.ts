import { ApiError, apiErrorFromResponse } from "./errors.ts";
import { readDeviceKey } from "../storage.ts";

const REQUEST_TIMEOUT_MS = 8000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    throw new ApiError("network");
  } finally {
    clearTimeout(timer);
  }
}

export function authHeaders(): Record<string, string> {
  const key = readDeviceKey();
  const h: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  };
  if (key) h.authorization = `Device ${key}`;
  return h;
}

export async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithTimeout(url, {
    ...init,
    headers: { ...authHeaders(), ...(init?.headers as Record<string, string>) },
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function postJson<T>(url: string, body: unknown = {}): Promise<T> {
  return jsonRequest<T>(url, { method: "POST", body: JSON.stringify(body) });
}
