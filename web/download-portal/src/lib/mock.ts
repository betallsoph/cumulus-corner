// In-browser mock for shared-contracts/api/download.en.md (when PUBLIC_DOWNLOAD_API is unset).

import manifest from "./fixture-manifest.json";

export type DownloadStatus = "processing" | "ready" | "locked" | "expired";

export type DownloadLang = "vi" | "en" | null;

export interface DownloadFile {
  id: string;
  kind: "print" | "photo" | "gif" | "video";
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  bytes: number;
  contentType: string;
  fileName: string;
}

export interface DownloadSession {
  status: DownloadStatus;
  shotAt: string;
  expiresAt: string;
  boothNumber: number;
  lang: DownloadLang;
  files: DownloadFile[];
  zip: { url: string; bytes: number } | null;
  unlock: { amount: number; currency: "VND" } | null;
}

export interface UnlockPayment {
  paymentId: string;
  amount: number;
  qrImageUrl: string;
  bank: {
    bankName: string;
    accountNumber: string;
    accountName: string;
    transferNote: string;
  };
  expiresAt: string;
}

export interface UnlockStatus {
  status: "pending" | "paid" | "expired";
}

export class MockApiError extends Error {
  constructor(
    public readonly kind: "notFound" | "tooMany" | "conflict",
    message?: string,
  ) {
    super(message ?? kind);
    this.name = "MockApiError";
  }
}

const UNLOCK_AMOUNT = 10_000;
const PROCESSING_MS = 8_000;
const AUTO_PAY_MS = 5_000;
let suppressAutoPay = false;
const MOCK_DELAY_MS = 300;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const KNOWN_CODES = new Set(["ready", "processing", "locked", "expired", "toomany", "offline"]);

let offlineSessionFailed = false;

function mediaOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) return window.location.origin;
  return "http://127.0.0.1:4322";
}

function fixtureUrl(fileName: string, lockedPreview = false): string {
  const rel = lockedPreview ? `locked/${fileName}` : fileName;
  return `${mediaOrigin()}/fixtures/${rel}`;
}

function fixtureBytes(fileName: string, lockedPreview = false): number {
  const key = lockedPreview ? `locked/${fileName}` : fileName;
  return manifest[key as keyof typeof manifest] ?? 0;
}

function sessionTimes() {
  const shotAt = new Date(Date.now() - 12 * 60_000).toISOString();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60_000).toISOString();
  return { shotAt, expiresAt };
}

function sampleFiles(lockedPreview: boolean): DownloadFile[] {
  return [
    {
      id: "print-1",
      kind: "print",
      url: fixtureUrl("photo-a.jpg", lockedPreview),
      thumbUrl: fixtureUrl("thumb-a.jpg", lockedPreview),
      width: 48,
      height: 32,
      bytes: fixtureBytes("photo-a.jpg", lockedPreview),
      contentType: "image/jpeg",
      fileName: "print.jpg",
    },
    {
      id: "photo-1",
      kind: "photo",
      url: fixtureUrl("photo-b.jpg", lockedPreview),
      thumbUrl: fixtureUrl("thumb-b.jpg", lockedPreview),
      width: 40,
      height: 40,
      bytes: fixtureBytes("photo-b.jpg", lockedPreview),
      contentType: "image/jpeg",
      fileName: "photo.jpg",
    },
    {
      id: "gif-1",
      kind: "gif",
      url: fixtureUrl("booth.gif", lockedPreview),
      thumbUrl: fixtureUrl("booth.gif", lockedPreview),
      width: 16,
      height: 16,
      bytes: fixtureBytes("booth.gif", lockedPreview),
      contentType: "image/gif",
      fileName: "booth.gif",
    },
    {
      id: "video-1",
      kind: "video",
      url: fixtureUrl("clip.mp4", lockedPreview),
      thumbUrl: fixtureUrl("thumb-c.jpg", lockedPreview),
      width: 64,
      height: 48,
      bytes: fixtureBytes("clip.mp4", lockedPreview),
      contentType: "video/mp4",
      fileName: "clip.mp4",
    },
  ];
}

function readySession(): DownloadSession {
  const files = sampleFiles(false);
  const zipBytes = files.reduce((n, f) => n + f.bytes, 0) + 200;
  return {
    status: "ready",
    ...sessionTimes(),
    boothNumber: 3,
    lang: "vi",
    files,
    zip: { url: fixtureUrl("session.zip"), bytes: zipBytes },
    unlock: null,
  };
}

const processingFirstSeen = new Map<string, number>();
const unlockedCodes = new Set<string>();

interface PaymentRecord {
  code: string;
  createdAt: number;
  paidAt: number | null;
  autoPayTimer: ReturnType<typeof setTimeout> | null;
}

const payments = new Map<string, PaymentRecord>();

function assertKnownCode(code: string) {
  if (code === "toomany") throw new MockApiError("tooMany");
  if (!KNOWN_CODES.has(code)) throw new MockApiError("notFound");
}

function isProcessingReady(code: string): boolean {
  const t0 = processingFirstSeen.get(code);
  if (t0 == null) return false;
  return Date.now() - t0 >= PROCESSING_MS;
}

function markPaid(paymentId: string) {
  const rec = payments.get(paymentId);
  if (!rec || rec.paidAt != null) return;
  rec.paidAt = Date.now();
  if (rec.autoPayTimer) clearTimeout(rec.autoPayTimer);
  unlockedCodes.add(rec.code);
}

function pay(paymentId?: string) {
  if (paymentId) {
    markPaid(paymentId);
    return;
  }
  for (const id of payments.keys()) markPaid(id);
}

function disableAutoPay() {
  suppressAutoPay = true;
}

export async function getDownloadSession(code: string): Promise<DownloadSession> {
  await wait(MOCK_DELAY_MS);
  assertKnownCode(code);
  if (code === "offline") {
    if (!offlineSessionFailed) {
      offlineSessionFailed = true;
      throw new TypeError("network offline");
    }
    return readySession();
  }
  if (code === "expired") {
    return {
      status: "expired",
      ...sessionTimes(),
      boothNumber: 3,
      lang: null,
      files: [],
      zip: null,
      unlock: null,
    };
  }
  if (unlockedCodes.has(code) || code === "ready") return readySession();
  if (code === "processing") {
    if (!processingFirstSeen.has(code)) processingFirstSeen.set(code, Date.now());
    if (isProcessingReady(code)) return readySession();
    return {
      status: "processing",
      ...sessionTimes(),
      boothNumber: 3,
      lang: "en",
      files: [],
      zip: null,
      unlock: null,
    };
  }
  if (code === "locked") {
    return {
      status: "locked",
      ...sessionTimes(),
      boothNumber: 3,
      lang: "vi",
      files: sampleFiles(true),
      zip: null,
      unlock: { amount: UNLOCK_AMOUNT, currency: "VND" },
    };
  }
  throw new MockApiError("notFound");
}

export async function startDownloadUnlock(code: string): Promise<UnlockPayment> {
  await wait(MOCK_DELAY_MS);
  assertKnownCode(code);
  if (code !== "locked" || unlockedCodes.has(code)) throw new MockApiError("conflict");
  const paymentId = `pay-${Math.random().toString(36).slice(2, 11)}`;
  const createdAt = Date.now();
  const autoPayTimer = suppressAutoPay ? null : setTimeout(() => markPaid(paymentId), AUTO_PAY_MS);
  payments.set(paymentId, { code, createdAt, paidAt: null, autoPayTimer });
  return {
    paymentId,
    amount: UNLOCK_AMOUNT,
    qrImageUrl: fixtureUrl("vietqr.png"),
    bank: {
      bankName: "Mock Bank",
      accountNumber: "1234567890",
      accountName: "CUMULUS CORNER",
      transferNote: `UNLOCK ${code.toUpperCase()}`,
    },
    expiresAt: new Date(createdAt + 15 * 60_000).toISOString(),
  };
}

export async function getDownloadUnlockStatus(code: string, paymentId: string): Promise<UnlockStatus> {
  await wait(120);
  assertKnownCode(code);
  const rec = payments.get(paymentId);
  if (!rec || rec.code !== code) throw new MockApiError("notFound");
  if (rec.paidAt != null) return { status: "paid" };
  if (Date.now() - rec.createdAt > 15 * 60_000) return { status: "expired" };
  return { status: "pending" };
}

if (typeof window !== "undefined") {
  window.__downloadMock = { pay, disableAutoPay };
}