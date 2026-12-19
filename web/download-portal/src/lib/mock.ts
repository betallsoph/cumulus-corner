import type { DownloadSession, UnlockPayment, UnlockStatus } from "./types.ts";

function notImplemented(): never {
  throw new Error("download mock not implemented");
}

export async function getDownloadSession(_code: string): Promise<DownloadSession> {
  notImplemented();
}

export async function startDownloadUnlock(_code: string): Promise<UnlockPayment> {
  notImplemented();
}

export async function getDownloadUnlockStatus(
  _code: string,
  _paymentId: string,
): Promise<UnlockStatus> {
  notImplemented();
}