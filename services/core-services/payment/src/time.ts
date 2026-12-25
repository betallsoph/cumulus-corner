/** Vietnam has one time zone and no daylight saving time. */
const OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Clock = () => Date;

/** The calendar day at the shop, as YYYY-MM-DD. */
export function shopDay(at: Date): string {
  return new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** "2026-12-25 14:03:00", the way Vietnamese banks write a time. */
export function shopClockText(at: Date): string {
  return new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 19).replace("T", " ");
}

/** Start (included) and end (excluded) of a shop day, or null if the text is not a real date. */
export function dayRange(day: string): { from: Date; to: Date } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const midnightUtc = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(midnightUtc) || new Date(midnightUtc).toISOString().slice(0, 10) !== day) return null;
  const from = midnightUtc - OFFSET_MS;
  return { from: new Date(from), to: new Date(from + DAY_MS) };
}

export function addMs(at: Date, ms: number): Date {
  return new Date(at.getTime() + ms);
}

export const minutes = (n: number) => n * 60_000;
export const seconds = (n: number) => n * 1000;
