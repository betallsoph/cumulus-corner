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

/** "21:00" as minutes after midnight, or null if the text is not a time of day. */
export function clockMinutes(text: string): number | null {
  const [, h, m] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text) ?? [];
  return h === undefined ? null : Number(h) * 60 + Number(m);
}

/** The day the shop is working on. It begins at `newDayAt`, so closing after midnight still belongs to the evening before. */
export function workingDay(newDayAt: string, now: Date): { day: string; from: Date; to: Date } {
  const late = minutes(clockMinutes(newDayAt)!);
  const day = shopDay(addMs(now, -late));
  const { from, to } = dayRange(day)!;
  return { day, from: addMs(from, late), to: addMs(to, late) };
}

/** When the clock at the shop shows `time` during this working day. */
export function atClock(newDayAt: string, day: string, time: string): Date {
  const [begin, at] = [clockMinutes(newDayAt)!, clockMinutes(time)!];
  return addMs(dayRange(day)!.from, minutes(at) + (at < begin ? DAY_MS : 0));
}

export function addMs(at: Date, ms: number): Date {
  return new Date(at.getTime() + ms);
}

export const minutes = (n: number) => n * 60_000;
export const seconds = (n: number) => n * 1000;
