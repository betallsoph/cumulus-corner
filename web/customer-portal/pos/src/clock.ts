// Server time: offset from iPad clock (plan §8.6).

let offsetMs = 0;

/** Update offset from serverTime (ISO) and client receive instant */
export function syncServerTime(serverTimeIso: string, clientMs: number = Date.now()): void {
  offsetMs = new Date(serverTimeIso).getTime() - clientMs;
}

/** Current time adjusted to server */
export function now(): Date {
  return new Date(Date.now() + offsetMs);
}

/** Current offset (ms), for tests */
export function getOffsetMs(): number {
  return offsetMs;
}

/** Clear offset, for tests */
export function resetClock(): void {
  offsetMs = 0;
}