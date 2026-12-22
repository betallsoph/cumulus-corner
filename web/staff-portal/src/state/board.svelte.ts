import { ApiError, loadStaffApi, staffApiBase } from "../api/index.ts";
import type {
  AddonOrder,
  BoothLock,
  CashEntry,
  Catalog,
  DeviceStatus,
  DiscrepancyAlert,
  Shift,
  ShiftState,
  StaffOrder,
  StaffStatus,
  UnmatchedPayment,
} from "../api/types.ts";
import { now, syncServerTime } from "../clock.ts";
import { pollWhileDisconnectedSec, reconnectBackoffSec } from "../config.ts";

export interface BoardSnapshot {
  /** True until the first complete answer: an empty board would look like "no orders, no shift". */
  loading: boolean;
  /** The first load failed at least once and is being tried again. */
  loadFailed: boolean;
  unauthorized: boolean;
  status: StaffStatus | null;
  catalog: Catalog | null;
  orders: StaffOrder[];
  devices: DeviceStatus[];
  connected: boolean;
  lastUpdateAt: Date | null;
  mock: boolean;
  shiftState: ShiftState;
  shiftsToday: Shift[];
  alertsToday: DiscrepancyAlert[];
  addons: AddonOrder[];
  cashEntries: CashEntry[];
  unmatchedPayments: UnmatchedPayment[];
  /** Last lock heard per booth; the ones already over are filtered out when shown. */
  boothLocks: BoothLock[];
}

type RefreshResult = "ok" | "unauthorized" | "failed";

export type Board = BoardSnapshot & {
  refreshOrder: (id: string) => Promise<void>;
  refreshAll: () => Promise<RefreshResult>;
  start: () => () => void;
};

const emptyShiftState = (): ShiftState => ({
  shift: null,
  lastClosed: null,
  entries: [],
  cashCollectedVnd: 0,
});

/** Replaces the item with the same id, or adds it when it is new. */
function upsert<T extends { id: string }>(list: T[], item: T, where: "start" | "end" = "start"): T[] {
  if (list.some((x) => x.id === item.id)) return list.map((x) => (x.id === item.id ? item : x));
  return where === "start" ? [item, ...list] : [...list, item];
}

export function createBoard(): Board {
  let loading = $state(true);
  let loadFailed = $state(false);
  let unauthorized = $state(false);
  let status = $state<StaffStatus | null>(null);
  let catalog = $state<Catalog | null>(null);
  let orders = $state<StaffOrder[]>([]);
  let devices = $state<DeviceStatus[]>([]);
  let connected = $state(false);
  let lastUpdateAt = $state<Date | null>(null);
  let mock = $state(!staffApiBase());
  let shiftState = $state<ShiftState>(emptyShiftState());
  let shiftsToday = $state<Shift[]>([]);
  let alertsToday = $state<DiscrepancyAlert[]>([]);
  let addons = $state<AddonOrder[]>([]);
  let cashEntries = $state<CashEntry[]>([]);
  let unmatchedPayments = $state<UnmatchedPayment[]>([]);
  let boothLocks = $state<BoothLock[]>([]);

  let apiRef: Awaited<ReturnType<typeof loadStaffApi>> | null = null;
  let connectedRef = false;
  /** The last reload failed, so the lists may be old even while the live channel is up. */
  let stale = false;

  const touch = () => {
    lastUpdateAt = now();
  };

  /**
   * A reload answers with what the server knew when it read the lists, so an event that
   * arrives meanwhile is newer. Each running reload collects those events and applies them
   * again on top of its answer; without this a new card could disappear.
   */
  let reloads: (() => void)[][] = [];
  const applyEvent = (change: () => void) => {
    change();
    touch();
    for (const missed of reloads) missed.push(change);
  };
  const reload = async <T>(read: () => Promise<T>, apply: (answer: T) => void) => {
    const missed: (() => void)[] = [];
    reloads.push(missed);
    try {
      apply(await read());
      for (const change of missed) change();
      touch();
    } finally {
      reloads = reloads.filter((r) => r !== missed);
    }
  };

  const mergeShiftState = (st: ShiftState) => {
    shiftState = st;
    cashEntries = st.entries;
  };

  const refreshAll = async (): Promise<RefreshResult> => {
    const api = apiRef;
    if (!api) return "failed";
    try {
      await reload(
        () =>
          Promise.all([
            api.getStatus(),
            api.getCatalog(),
            api.listOrders(),
            api.listDevices(),
            api.getShift(),
            api.listShifts(),
            api.listAlerts(),
            api.listAddons(),
            api.listUnmatchedPayments(),
          ]),
        ([st, cat, ords, devs, shift, dayShifts, dayAlerts, dayAddons, dayUnmatched]) => {
          syncServerTime(st.serverTime);
          status = st;
          catalog = cat;
          orders = ords;
          devices = devs;
          mergeShiftState(shift);
          shiftsToday = dayShifts;
          alertsToday = dayAlerts;
          addons = dayAddons;
          unmatchedPayments = dayUnmatched;
        },
      );
      stale = false;
      connected = connectedRef;
      return "ok";
    } catch (e) {
      if (e instanceof ApiError && e.kind === "unauthorized") {
        unauthorized = true;
        loading = false;
        return "unauthorized";
      }
      // The poll below tries again; until then the board says it is not up to date.
      stale = true;
      connected = false;
      return "failed";
    }
  };

  const refreshOrder = async (id: string) => {
    const api = apiRef;
    if (!api) return;
    try {
      await reload(
        () => api.getOrder(id),
        (o) => {
          orders = upsert(orders, o);
        },
      );
    } catch (e) {
      if (e instanceof ApiError && e.kind === "unauthorized") unauthorized = true;
      if (e instanceof ApiError && e.kind === "notFound") await refreshAll();
      throw e;
    }
  };

  const start = () => {
    let unsub: (() => void) | undefined;
    let dead = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const firstLoad = async (): Promise<RefreshResult> => {
      for (let attempt = 0; ; attempt++) {
        const result = await refreshAll();
        if (result !== "failed" || dead) return result;
        loadFailed = true;
        const wait = reconnectBackoffSec[Math.min(attempt, reconnectBackoffSec.length - 1)]!;
        await new Promise<void>((resolve) => {
          retryTimer = setTimeout(resolve, wait * 1000);
        });
        if (dead) return result;
      }
    };

    void (async () => {
      try {
        const api = await loadStaffApi();
        if (dead) return;
        apiRef = api;
        mock = api.mock;
        const result = await firstLoad();
        if (dead) return;
        loading = false;
        if (result !== "ok") return;
        unsub = api.subscribe({
          onStatus: (s) => {
            syncServerTime(s.serverTime);
            applyEvent(() => {
              status = s;
            });
          },
          onOrder: (o) =>
            applyEvent(() => {
              orders = upsert(orders, o);
            }),
          onDevice: (d) =>
            applyEvent(() => {
              devices = upsert(devices, d, "end");
            }),
          onCatalog: () => void refreshAll(),
          onShift: (st) => applyEvent(() => mergeShiftState(st)),
          onAddon: (o) =>
            applyEvent(() => {
              addons = upsert(addons, o);
            }),
          onAlert: (a) =>
            applyEvent(() => {
              alertsToday = upsert(alertsToday, a);
            }),
          onUnmatchedPayment: (p) =>
            applyEvent(() => {
              unmatchedPayments = upsert(unmatchedPayments, p);
            }),
          onBoothLock: (lock) =>
            applyEvent(() => {
              boothLocks = [
                ...boothLocks.filter((x) => x.boothNumber !== lock.boothNumber),
                lock,
              ];
            }),
          onConnect: () => {
            connectedRef = true;
            connected = true;
            // Sync after the live stream is up (including the first connect) so we
            // do not miss events that fired while the subscription was still opening.
            void refreshAll();
          },
          onDisconnect: () => {
            connectedRef = false;
            connected = false;
          },
        });
      } catch (e) {
        if (e instanceof ApiError && e.kind === "unauthorized") unauthorized = true;
        loading = false;
      }
    })();

    const pollTimer = setInterval(() => {
      if (!loading && !unauthorized && (!connectedRef || stale)) void refreshAll();
    }, pollWhileDisconnectedSec * 1000);

    return () => {
      dead = true;
      unsub?.();
      clearInterval(pollTimer);
      clearTimeout(retryTimer);
    };
  };

  return {
    get loading() {
      return loading;
    },
    get loadFailed() {
      return loadFailed;
    },
    get unauthorized() {
      return unauthorized;
    },
    get status() {
      return status;
    },
    get catalog() {
      return catalog;
    },
    get orders() {
      return orders;
    },
    get devices() {
      return devices;
    },
    get connected() {
      return connected;
    },
    get lastUpdateAt() {
      return lastUpdateAt;
    },
    get mock() {
      return mock;
    },
    get shiftState() {
      return shiftState;
    },
    get shiftsToday() {
      return shiftsToday;
    },
    get alertsToday() {
      return alertsToday;
    },
    get addons() {
      return addons;
    },
    get cashEntries() {
      return cashEntries;
    },
    get unmatchedPayments() {
      return unmatchedPayments;
    },
    get boothLocks() {
      return boothLocks;
    },
    refreshOrder,
    refreshAll,
    start,
  };
}