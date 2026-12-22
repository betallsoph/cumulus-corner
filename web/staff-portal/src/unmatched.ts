import { copy } from "./copy.ts";
import type { BoothLock, UnmatchedPayment } from "./api/types.ts";

/** Payments nobody handled yet, oldest first. */
export function unmatchedOpen(payments: UnmatchedPayment[]): UnmatchedPayment[] {
  return payments
    .filter((p) => p.resolvedAt == null)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

export function unmatchedReasonText(p: UnmatchedPayment): string {
  return copy.unmatchedReason[p.reason](p.suggestedCode ?? "");
}

export function activeBoothLocks(locks: BoothLock[], nowMs: number): BoothLock[] {
  return locks
    .filter((l) => new Date(l.lockedUntil).getTime() > nowMs)
    .sort((a, b) => a.boothNumber - b.boothNumber);
}
