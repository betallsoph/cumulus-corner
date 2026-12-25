// App-server download API: shared-contracts/api/download.en.md (mock when PUBLIC_DOWNLOAD_API is unset).

import { PUBLIC_DOWNLOAD_API } from "$app/env/public";
import type { DownloadSession, UnlockPayment, UnlockStatus } from "./types.ts";

export type DownloadApiErrorKind = "not-found" | "too-many" | "conflict" | "unavailable" | "network";

export class DownloadApiError extends Error {
  constructor(
    public kind: DownloadApiErrorKind,
    message?: string,
  ) {
    super(message ?? kind);
    this.name = "DownloadApiError";
  }
}

export interface DownloadApi {
  getDownloadSession(code: string): Promise<DownloadSession>;
  startDownloadUnlock(code: string): Promise<UnlockPayment>;
  getDownloadUnlockStatus(code: string, paymentId: string): Promise<UnlockStatus>;
}

export function readDownloadApiBase(): string {
  return PUBLIC_DOWNLOAD_API.trim();
}

export function mapDownloadApiStatus(status: number): DownloadApiError {
  if (status === 404) return new DownloadApiError("not-found");
  if (status === 409) return new DownloadApiError("conflict");
  if (status === 429) return new DownloadApiError("too-many");
  if (status === 503) return new DownloadApiError("unavailable");
  return new DownloadApiError("network", `HTTP ${status}`);
}

async function mapResponse(res: Response): Promise<DownloadApiError> {
  return mapDownloadApiStatus(res.status);
}

async function request(url: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      cache: "no-store",
      ...init,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new DownloadApiError("network");
  }
  if (!res.ok) throw await mapResponse(res);
  return res;
}

export function httpDownloadApi(base: string): DownloadApi {
  const root = base.replace(/\/+$/, "");
  const enc = encodeURIComponent;
  return {
    async getDownloadSession(code) {
      return (await request(`${root}/download-sessions/${enc(code)}`)).json() as Promise<DownloadSession>;
    },
    async startDownloadUnlock(code) {
      const res = await request(`${root}/download-sessions/${enc(code)}/unlock`, { method: "POST" });
      return res.json() as Promise<UnlockPayment>;
    },
    async getDownloadUnlockStatus(code, paymentId) {
      return (
        await request(`${root}/download-sessions/${enc(code)}/unlock/${enc(paymentId)}`)
      ).json() as Promise<UnlockStatus>;
    },
  };
}

async function resolveApi(): Promise<DownloadApi> {
  const base = readDownloadApiBase();
  if (base) return httpDownloadApi(base);
  const mock = await import("./mock.ts");
  return {
    getDownloadSession: (code) => mock.getDownloadSession(code),
    startDownloadUnlock: (code) => mock.startDownloadUnlock(code),
    getDownloadUnlockStatus: (code, paymentId) => mock.getDownloadUnlockStatus(code, paymentId),
  };
}

export async function getDownloadSession(code: string): Promise<DownloadSession> {
  const api = await resolveApi();
  return api.getDownloadSession(code);
}

export async function startDownloadUnlock(code: string): Promise<UnlockPayment> {
  const api = await resolveApi();
  return api.startDownloadUnlock(code);
}

export async function getDownloadUnlockStatus(
  code: string,
  paymentId: string,
): Promise<UnlockStatus> {
  const api = await resolveApi();
  return api.getDownloadUnlockStatus(code, paymentId);
}