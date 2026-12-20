import { copy } from "./copy.ts";
import type {
  CashEntry,
  DifferenceLevel,
  DiscrepancyAlert,
  Shift,
  ShiftCloseResult,
} from "./api/types.ts";
import { money } from "./format.ts";

export function cashCollectedFromEntries(entries: CashEntry[]): number {
  return entries.reduce((sum, e) => sum + e.amountVnd, 0);
}

export function expectedCashVnd(openingAmountVnd: number, entries: CashEntry[]): number {
  return openingAmountVnd + cashCollectedFromEntries(entries);
}

export function closeResultSummary(result: ShiftCloseResult): string {
  const diff = result.differenceVnd;
  if (result.level === "match") return copy.shiftCloseMatch;
  if (result.level === "small") {
    return copy.shiftCloseSmall(money(diff));
  }
  return copy.shiftCloseAlert(money(diff));
}

export function alertBannerText(alert: DiscrepancyAlert, staffName: string): string {
  const amount = money(alert.differenceVnd);
  if (alert.differenceVnd < 0) {
    return copy.alertBannerShort(staffName, amount);
  }
  if (alert.differenceVnd > 0) {
    return copy.alertBannerOver(staffName, amount);
  }
  return copy.alertBannerShort(staffName, amount);
}

export function shiftRowDifference(
  shift: Shift,
  summary: ShiftCloseResult | undefined,
): number | null {
  if (summary && summary.shift.id === shift.id) return summary.differenceVnd;
  if (shift.countedAmountVnd == null) return null;
  return null;
}

export function differenceLevelLabel(level: DifferenceLevel): string {
  return copy.differenceLevel[level];
}