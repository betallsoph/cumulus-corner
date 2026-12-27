import addonsJson from "../../../../../shared-contracts/data/addons.json";
import type {
  AddonItemId,
  AddonOrder,
  CashEntry,
  DiscrepancyAlert,
  Shift,
  ShiftCloseResult,
  ShiftState,
} from "../types.ts";
import { ApiError } from "../errors.ts";
import { mockVietQr } from "./hand-sold.ts";

/** Mirrors fake payment server settings (not used in UI logic). */
export const mockDiscrepancyThresholdVnd = 10_000;
export const mockAddonAutoPayMs = 8_000;
const ADDON_QR_TTL_MS = 30 * 60 * 1000;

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

function cashCollected(sh: ShiftRec): number {
  return sh.entries.reduce((s, e) => s + e.amountVnd, 0);
}

function shiftPublic(sh: ShiftRec): Shift {
  const collected = cashCollected(sh);
  if (sh.status === "closed" && sh.expectedAmountVnd != null) {
    const { entries: _e, ...rest } = sh;
    void _e;
    return { ...rest, cashCollectedVnd: collected };
  }
  const expected = sh.openingAmountVnd + collected;
  const { entries: _e, ...rest } = sh;
  void _e;
  return {
    ...rest,
    cashCollectedVnd: collected,
    expectedAmountVnd: expected,
    differenceVnd: null,
  };
}

export interface ShiftAddonDeps {
  shopCode: string;
  now: () => number;
  reportRecipients: string[];
  onShiftEvent: (state: ShiftState) => void;
  onAddonEvent: (order: AddonOrder) => void;
  onAlertEvent: (alert: DiscrepancyAlert) => void;
  schedule: (ms: number, fn: () => void) => void;
  bankOnline: () => boolean;
}

export function createShiftAddonStore(deps: ShiftAddonDeps) {
  const shifts: ShiftRec[] = [];
  const alerts: DiscrepancyAlert[] = [];
  const addons = new Map<string, AddonOrder>();
  let shiftSeq = 0;
  let addonSeq = 0;
  let alertSeq = 0;

  const catalog = addonsJson.items as {
    id: AddonItemId;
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
    const open = openShiftLocked();
    return {
      shift: open ? shiftPublic(open) : null,
      lastClosed: lastClosedLocked() ? shiftPublic(lastClosedLocked()!) : null,
      entries: open ? [...open.entries] : [],
      cashCollectedVnd: open ? cashCollected(open) : 0,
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
    if (!sh) throw new ApiError("conflict", "no_open_shift", "no_open_shift");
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
        .map((sh) => shiftPublic(sh));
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
        cashCollectedVnd: 0,
        expectedAmountVnd: openingAmountVnd,
        differenceVnd: null,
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
      return shiftPublic(sh);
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
      sh.expectedAmountVnd = expected;
      sh.differenceVnd = diff;
      sh.cashCollectedVnd = cashCollected(sh);
      const entries = [...sh.entries];
      emitShift();
      return {
        shift: shiftPublic(sh),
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
    /** A new order from booth 1. The customer pays at the counter. */
    createAddon(itemId: "extra_print" | "digital_upgrade" | "reshoot_3"): AddonOrder {
      const priceVnd = catalog.find((x) => x.id === itemId)!.priceVnd;
      addonSeq += 1;
      const order: AddonOrder = {
        id: `addon-${addonSeq}`,
        code: `DL-M${String(addonSeq).padStart(3, "0")}`,
        boothNumber: 1,
        items: [{ id: itemId, quantity: 1, amountVnd: priceVnd }],
        totalVnd: priceVnd,
        paymentMethod: "cash",
        status: "awaiting_cash",
        cancelReason: null,
        printState: "none",
        digitalUnlocked: false,
        createdAt: new Date(deps.now()).toISOString(),
        paidAt: null,
      };
      addons.set(order.id, order);
      deps.onAddonEvent(order);
      return order;
    },
    confirmAddonCash(id: string): AddonOrder {
      const o = unpaidAddon(id);
      const sh = requireOpenShift();
      addCashEntry(sh, o.totalVnd, "addon", id);
      return payAddon(o, "cash");
    },
    /** While the bank works, the mock customer scans the code and pays by itself. */
    showAddonQr(id: string): AddonOrder {
      const o = unpaidAddon(id);
      if (o.status === "awaiting_payment") return o;
      if (!deps.bankOnline()) throw new ApiError("network", undefined, "payment_offline");
      const bank = {
        qrPayload: mockVietQr(o.totalVnd, o.code!),
        transferNote: o.code!,
        expiresAt: new Date(deps.now() + ADDON_QR_TTL_MS).toISOString(),
      };
      o.status = "awaiting_payment";
      o.paymentMethod = "qr";
      o.bank = bank;
      deps.onAddonEvent(o);
      deps.schedule(mockAddonAutoPayMs, () => {
        if (o.bank === bank && deps.bankOnline()) payAddon(o, "qr");
      });
      deps.schedule(ADDON_QR_TTL_MS, () => {
        if (o.bank !== bank) return;
        o.status = "awaiting_cash";
        o.paymentMethod = "cash";
        o.bank = null;
        deps.onAddonEvent(o);
      });
      return o;
    },
    cancelAddon(id: string, reason: string) {
      const o = unpaidAddon(id);
      o.status = "cancelled";
      o.bank = null;
      o.cancelReason = reason.trim();
      deps.onAddonEvent(o);
      return o;
    },
  };

  function unpaidAddon(id: string): AddonOrder {
    const o = addons.get(id);
    if (!o) throw new ApiError("notFound");
    if (o.status !== "awaiting_cash" && o.status !== "awaiting_payment") throw new ApiError("conflict");
    return o;
  }

  function payAddon(o: AddonOrder, method: AddonOrder["paymentMethod"]): AddonOrder {
    o.status = "paid";
    o.paymentMethod = method;
    o.bank = null;
    o.paidAt = new Date(deps.now()).toISOString();
    o.printState = o.items.some((it) => it.id === "extra_print") ? "waiting_to_print" : "none";
    o.digitalUnlocked = o.items.some((it) => it.id === "digital_upgrade");
    deps.onAddonEvent(o);
    return o;
  }
}
