let offsetMs = 0;

export function syncServerTime(
  serverTimeIso: string,
  clientMs: number = Date.now(),
): void {
  offsetMs = new Date(serverTimeIso).getTime() - clientMs;
}

export function now(): Date {
  return new Date(Date.now() + offsetMs);
}

export function getOffsetMs(): number {
  return offsetMs;
}

export function resetClock(): void {
  offsetMs = 0;
}