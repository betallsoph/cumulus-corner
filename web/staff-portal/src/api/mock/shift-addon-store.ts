import addonsJson from "../../../../../shared-contracts/data/addons.json";
import type {
  AddonOrder,
  CashEntry,
  DiscrepancyAlert,
  Shift,
  ShiftCloseResult,
  ShiftState,
} from "../types.ts";
import { ApiError } from "../errors.ts";

/** Mirrors fake payment server settings (not used in UI logic). */
export const mockDiscrepancyThresholdVnd = 10_000;
export const mockAddonAutoPayMs = 8_000;

const VN_TZ = "Asia/Ho_Chi_Minh";

function shopDay(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  return d.toLocaleDateString("en-CA", { timeZone: VN_TZ });
}

function differenceLevel(diffVnd: number): "match" | "small" | "alert" {
  if (diffVnd === 0) return "match";
  const abs = Math.abs(diffVnd);
  if (abs >= mockDiscrepancyThresholdVnd) return "alert";
  return "small";
}

type ShiftRec = Shift & { entries: CashEntry[] };

export interface ShiftAddonDeps {
  shopCode: string;
  now: () => number;
  reportRecipients: string[];
  onShiftEvent: (state: ShiftState) => void;
  onAddonEvent: (order: AddonOrder) => void;
  onAlertEvent: (alert: DiscrepancyAlert) => void;
  schedule: (ms: number, fn: () => void) => void;
}

export function createShiftAddonStore(deps: ShiftAddonDeps) {
  const shifts: ShiftRec[] = [];
  const alerts: DiscrepancyAlert[] = [];
  const addons = new Map<string, AddonOrder>();
  let shiftSeq = 0;
  let addonSeq = 0;
  let alertSeq = 0;

  const catalog = addonsJson.items as {
    id: "extra_print" | "digital_upgrade";
    priceVnd: number;
    maxPerOrder: number;
  }[];

  function openShiftLocked(): ShiftRec | null {
    for (const sh of shifts) {
      if (sh.status === "open" && sh.shopCode === deps.shopCode) return sh;
    }
    return null;
  }

  function lastClosedLocked(): ShiftRec | null {
    let last: ShiftRec | null = null;
    for (const sh of shifts) {
      if (sh.status !== "closed" || sh.shopCode !== deps.shopCode) continue;
      if (!sh.closedAt) continue;
      if (!last || new Date(sh.closedAt).getTime() > new Date(last.closedAt!).getTime()) {
        last = sh;
      }
    }
    return last;
  }

  function shiftState(): ShiftState {
    return {
      shift: openShiftLocked(),
      lastClosed: lastClosedLocked(),
    };
  }

  function emitShift() {
    deps.onShiftEvent(shiftState());
  }

  function addCashEntry(shift: ShiftRec, amountVnd: number, source: CashEntry["source"], ref: string) {
    if (shift.status !== "open" || amountVnd <= 0) return;
    shift.entries.push({
      at: new Date(deps.now()).toISOString(),
      amountVnd,
      source,
      referenceId: ref,
    });
    emitShift();
  }

  function requireOpenShift(): ShiftRec {
    const sh = openShiftLocked();
    if (!sh) throw new ApiError("conflict", "no_open_shift");
    return sh;
  }

  function createAlert(
    shiftId: string,
    type: DiscrepancyAlert["type"],
    expected: number,
    counted: number,
    diff: number,
    note: string | null,
  ): DiscrepancyAlert {
    alertSeq += 1;
    const alert: DiscrepancyAlert = {
      id: `alert-${alertSeq}`,
      shiftId,
      shopCode: deps.shopCode,
      type,
      expectedAmountVnd: expected,
      countedAmountVnd: counted,
      differenceVnd: diff,
      note,
      recipients: [...deps.reportRecipients],
      createdAt: new Date(deps.now()).toISOString(),
    };
    alerts.push(alert);
    deps.onAlertEvent(alert);
    return alert;
  }

  return {
    getShiftState: () => shiftState(),
    listShifts(day?: string) {
      const d = day?.trim() || shopDay(deps.now());
      return shifts
        .filter((sh) => sh.shopCode === deps.shopCode && shopDay(sh.openedAt) === d)
        .map((sh) => {
          const { entries, ...rest } = sh;
          void entries;
          return rest;
        });
    },
    listAlerts(day?: string) {
      const d = day?.trim() || shopDay(deps.now());
      return alerts.filter(
        (a) => a.shopCode === deps.shopCode && shopDay(a.createdAt) === d,
      );
    },
    listAddons(day?: string) {
      const d = day?.trim() || shopDay(deps.now());
      return [...addons.values()].filter((o) => shopDay(o.createdAt) === d);
    },
    openShift(staffName: string, openingAmountVnd: number): Shift {
      const name = staffName.trim();
      if (!name || openingAmountVnd < 0) throw new ApiError("invalid");
      if (openShiftLocked()) throw new ApiError("conflict", "shift_already_open");
      shiftSeq += 1;
      const sh: ShiftRec = {
        id: `shift-${shiftSeq}`,
        shopCode: deps.shopCode,
        staffName: name,
        openedAt: new Date(deps.now()).toISOString(),
        openingAmountVnd,
        closedAt: null,
        countedAmountVnd: null,
        note: null,
        status: "open",
        entries: [],
      };
      shifts.push(sh);
      const last = lastClosedLocked();
      if (last?.countedAmountVnd != null) {
        const prev = last.countedAmountVnd;
        const diff = openingAmountVnd - prev;
        if (diff !== 0 && differenceLevel(diff) === "alert") {
          createAlert(sh.id, "handover", prev, openingAmountVnd, diff, null);
        }
      }
      emitShift();
      const { entries, ...out } = sh;
      void entries;
      return out;
    },
    closeShift(countedAmountVnd: number, note: string | null): ShiftCloseResult {
      if (countedAmountVnd < 0) throw new ApiError("invalid");
      const sh = requireOpenShift();
      const expected = sh.openingAmountVnd + sh.entries.reduce((s, e) => s + e.amountVnd, 0);
      const diff = countedAmountVnd - expected;
      const level = differenceLevel(diff);
      let alert: DiscrepancyAlert | null = null;
      if (level === "alert") {
        alert = createAlert(sh.id, "close", expected, countedAmountVnd, diff, note);
      }
      sh.status = "closed";
      sh.closedAt = new Date(deps.now()).toISOString();
      sh.countedAmountVnd = countedAmountVnd;
      sh.note = note;
      const entries = [...sh.entries];
      emitShift();
      const { entries: _closedEntries, ...shiftOut } = sh;
      void _closedEntries;
      return {
        shift: shiftOut,
        expectedAmountVnd: expected,
        countedAmountVnd,
        differenceVnd: diff,
        level,
        entries,
        alert,
      };
    },
    recordTicketCash(orderId: string, amountVnd: number) {
      const sh = requireOpenShift();
      addCashEntry(sh, amountVnd, "ticket_order", orderId);
    },
    recordManualCash(orderId: string, amountVnd: number) {
      const sh = requireOpenShift();
      addCashEntry(sh, amountVnd, "manual_ticket", orderId);
    },
    ensureOpenShiftForCash() {
      requireOpenShift();
    },
    createAddonCash(extraPrints = 1): AddonOrder {
      const def = catalog.find((x) => x.id === "extra_print");
      const price = def?.priceVnd ?? 15_000;
      const qty = Math.max(1, extraPrints);
      addonSeq += 1;
      const id = `addon-${addonSeq}`;
      const order: AddonOrder = {
        id,
        boothNumber: 1,
        items: [{ id: "extra_print", quantity: qty, amountVnd: price * qty }],
        totalVnd: price * qty,
        paymentMethod: "cash",
        status: "awaiting_cash",
        cancelReason: null,
        printState: "none",
        digitalUnlocked: false,
        createdAt: new Date(deps.now()).toISOString(),
        paidAt: null,
      };
      addons.set(id, order);
      deps.onAddonEvent(order);
      return order;
    },
    createAddonQr(): AddonOrder {
      const def = catalog.find((x) => x.id === "digital_upgrade");
      const price = def?.priceVnd ?? 10_000;
      addonSeq += 1;
      const id = `addon-${addonSeq}`;
      const order: AddonOrder = {
        id,
        boothNumber: 1,
        items: [{ id: "digital_upgrade", quantity: 1, amountVnd: price }],
        totalVnd: price,
        paymentMethod: "qr",
        status: "awaiting_payment",
        cancelReason: null,
        printState: "none",
        digitalUnlocked: false,
        createdAt: new Date(deps.now()).toISOString(),
        paidAt: null,
      };
      addons.set(id, order);
      deps.onAddonEvent(order);
      deps.schedule(mockAddonAutoPayMs, () => markAddonPaid(id));
      return order;
    },
    confirmAddonCash(id: string): AddonOrder {
      const o = addons.get(id);
      if (!o) throw new ApiError("notFound");
      if (o.status !== "awaiting_cash") throw new ApiError("conflict");
      const sh = requireOpenShift();
      o.status = "paid";
      o.paidAt = new Date(deps.now()).toISOString();
      o.printState = "waiting_to_print";
      o.digitalUnlocked = o.items.some((it) => it.id === "digital_upgrade");
      addCashEntry(sh, o.totalVnd, "addon", id);
      addons.set(id, o);
      deps.onAddonEvent(o);
      return o;
    },
    cancelAddon(id: string, reason: string) {
      const o = addons.get(id);
      if (!o) throw new ApiError("notFound");
      if (o.status !== "awaiting_cash") throw new ApiError("conflict");
      o.status = "cancelled";
      o.cancelReason = reason.trim();
      addons.set(id, o);
      deps.onAddonEvent(o);
      return o;
    },
    getOpenEntries(): CashEntry[] {
      const sh = openShiftLocked();
      return sh ? [...sh.entries] : [];
    },
  };

  function markAddonPaid(id: string) {
    const o = addons.get(id);
    if (!o || o.status !== "awaiting_payment") return;
    o.status = "paid";
    o.paidAt = new Date(deps.now()).toISOString();
    o.printState = "waiting_to_print";
    o.digitalUnlocked = true;
    addons.set(id, o);
    deps.onAddonEvent(o);
  }
}