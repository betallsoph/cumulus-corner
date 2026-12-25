import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DownloadApiError,
  httpDownloadApi,
  mapDownloadApiStatus,
} from "../src/lib/api.ts";
import type { DownloadSession, UnlockPayment, UnlockStatus } from "../src/lib/types.ts";

describe("mapDownloadApiStatus", () => {
  it.each([
    [404, "not-found"],
    [409, "conflict"],
    [429, "too-many"],
    [503, "unavailable"],
    [500, "network"],
    [418, "network"],
  ] as const)("HTTP %i maps to %s", (status, kind) => {
    expect(mapDownloadApiStatus(status).kind).toBe(kind);
  });
});

describe("httpDownloadApi", () => {
  const base = "https://api.example.com/download";
  const session: DownloadSession = {
    status: "ready",
    shotAt: "2024-06-01T05:00:00+07:00",
    expiresAt: "2024-07-01T05:00:00+07:00",
    boothNumber: 2,
    lang: "vi",
    files: [],
    zip: null,
    unlock: null,
  };

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("GET session returns JSON on 200", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify(session), { status: 200, headers: { "content-type": "application/json" } }),
    );
    const api = httpDownloadApi(base);
    await expect(api.getDownloadSession("abc")).resolves.toEqual(session);
    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/download/download-sessions/abc",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("rejects 404 as not-found", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 404 }));
    await expect(httpDownloadApi(base).getDownloadSession("missing")).rejects.toMatchObject({
      kind: "not-found",
    } satisfies Partial<DownloadApiError>);
  });

  it("POST unlock rejects 409 as conflict", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 409 }));
    await expect(httpDownloadApi(base).startDownloadUnlock("code")).rejects.toMatchObject({
      kind: "conflict",
    });
  });

  it("GET unlock status rejects 429 as too-many", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response("", { status: 429 }));
    await expect(httpDownloadApi(base).getDownloadUnlockStatus("code", "pay-1")).rejects.toMatchObject({
      kind: "too-many",
    });
  });

  it("rejects network failures", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("offline"));
    await expect(httpDownloadApi(base).getDownloadSession("code")).rejects.toMatchObject({
      kind: "network",
    });
  });

  it("does not reuse responses between calls", async () => {
    const payment: UnlockPayment = {
      paymentId: "p1",
      amount: 10_000,
      qrImageUrl: "https://qr.test/x",
      bank: {
        bankName: "Bank",
        accountNumber: "123",
        accountName: "Shop",
        transferNote: "note",
      },
      expiresAt: "2024-06-01T06:00:00+07:00",
    };
    const status: UnlockStatus = { status: "pending" };
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify(session), { status: 200, headers: { "content-type": "application/json" } }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(payment), { status: 200, headers: { "content-type": "application/json" } }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(status), { status: 200, headers: { "content-type": "application/json" } }),
      );
    const api = httpDownloadApi(base);
    await api.getDownloadSession("c1");
    await api.startDownloadUnlock("c1");
    await api.getDownloadUnlockStatus("c1", "p1");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});