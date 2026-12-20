import { ApiError, loadStaffApi, staffApiBase } from "../api/index.ts";
import type {
  AddonOrder,
  CashEntry,
  Catalog,
  DeviceStatus,
  DiscrepancyAlert,
  Shift,
  ShiftCloseResult,
  ShiftState,
  StaffOrder,
  StaffStatus,
} from "../api/types.ts";
import { now, syncServerTime } from "../clock.ts";
import { pollWhileDisconnectedSec } from "../config.ts";
export interface BoardSnapshot {
  loading: boolean;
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
  closeSummaries: ShiftCloseResult[];
}

export type Board = BoardSnapshot & {
  refreshOrder: (id: string) => Promise<void>;
  refreshAll: () => Promise<boolean>;
  recordCashEntry: (entry: CashEntry) => void;
  applyCloseResult: (result: ShiftCloseResult) => void;
  syncOpenShiftEntries: () => Promise<void>;
  start: () => () => void;
};

const emptyShiftState = (): ShiftState => ({ shift: null, lastClosed: null });

export function createBoard(): Board {
  let loading = $state(true);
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
  let closeSummaries = $state<ShiftCloseResult[]>([]);
  let openShiftId = $state<string | null>(null);

  let apiRef: Awaited<ReturnType<typeof loadStaffApi>> | null = null;
  let connectedRef = false;
  let hadLiveConnectRef = false;

  const touch = () => {
    lastUpdateAt = now();
  };

  const resetCashForShift = (sh: Shift | null) => {
    if (!sh || sh.status !== "open") {
      cashEntries = [];
      openShiftId = null;
      return;
    }
    if (openShiftId !== sh.id) {
      openShiftId = sh.id;
      cashEntries = [];
    }
  };

  const mergeShiftState = (st: ShiftState) => {
    shiftState = st;
    resetCashForShift(st.shift);
  };

  const refreshAll = async (): Promise<boolean> => {
    const api = apiRef;
    if (!api) return true;
    try {
      const [st, cat, ords, devs, shift, dayShifts, dayAlerts, dayAddons] =
        await Promise.all([
          api.getStatus(),
          api.getCatalog(),
          api.listOrders(),
          api.listDevices(),
          api.getShift(),
          api.listShifts(),
          api.listAlerts(),
          api.listAddons(),
        ]);
      syncServerTime(st.serverTime);
      status = st;
      catalog = cat;
      orders = ords;
      devices = devs;
      mergeShiftState(shift);
      shiftsToday = dayShifts;
      alertsToday = dayAlerts;
      addons = dayAddons;
      await syncOpenShiftEntries();
      touch();
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.kind === "unauthorized") {
        unauthorized = true;
        loading = false;
        return false;
      }
      if (e instanceof ApiError && e.kind === "network") {
        connected = false;
        return true;
      }
      return true;
    }
  };

  const refreshOrder = async (id: string) => {
    const api = apiRef;
    if (!api) return;
    let o: StaffOrder;
    try {
      o = await api.getOrder(id);
    } catch (e) {
      if (e instanceof ApiError && e.kind === "unauthorized") unauthorized = true;
      if (e instanceof ApiError && e.kind === "notFound") await refreshAll();
      throw e;
    }
    const idx = orders.findIndex((x) => x.id === id);
    if (idx < 0) orders = [o, ...orders];
    else {
      const next = [...orders];
      next[idx] = o;
      orders = next;
    }
    touch();
  };

  const recordCashEntry = (entry: CashEntry) => {
    cashEntries = [...cashEntries, entry];
    touch();
  };

  const applyCloseResult = (result: ShiftCloseResult) => {
    const without = closeSummaries.filter((s) => s.shift.id !== result.shift.id);
    closeSummaries = [result, ...without];
    cashEntries = [];
    openShiftId = null;
    touch();
  };

  const syncOpenShiftEntries = async () => {
    const api = apiRef;
    if (!api?.getOpenShiftEntries) return;
    try {
      cashEntries = await api.getOpenShiftEntries();
    } catch {
      /* ignore */
    }
  };

  const start = () => {
    let unsub: (() => void) | undefined;
    let dead = false;

    void (async () => {
      try {
        const api = await loadStaffApi();
        if (dead) return;
        apiRef = api;
        mock = api.mock;
        const ok = await refreshAll();
        if (dead) return;
        loading = false;
        if (!ok) return;
        unsub = api.subscribe({
          onStatus: (s) => {
            syncServerTime(s.serverTime);
            status = s;
            touch();
          },
          onOrder: (o) => {
            const idx = orders.findIndex((x) => x.id === o.id);
            if (idx < 0) orders = [o, ...orders];
            else {
              const next = [...orders];
              next[idx] = o;
              orders = next;
            }
            touch();
          },
          onDevice: (d) => {
            const idx = devices.findIndex((x) => x.id === d.id);
            if (idx < 0) devices = [...devices, d];
            else {
              const next = [...devices];
              next[idx] = d;
              devices = next;
            }
            touch();
          },
          onCatalog: () => void refreshAll(),
          onShift: (st) => {
            mergeShiftState(st);
            void syncOpenShiftEntries();
            touch();
          },
          onAddon: (o) => {
            const idx = addons.findIndex((x) => x.id === o.id);
            if (idx < 0) addons = [o, ...addons];
            else {
              const next = [...addons];
              next[idx] = o;
              addons = next;
            }
            touch();
          },
          onAlert: (a) => {
            const idx = alertsToday.findIndex((x) => x.id === a.id);
            if (idx < 0) alertsToday = [a, ...alertsToday];
            else {
              const next = [...alertsToday];
              next[idx] = a;
              alertsToday = next;
            }
            touch();
          },
          onConnect: () => {
            const reconnect = hadLiveConnectRef;
            connectedRef = true;
            hadLiveConnectRef = true;
            connected = true;
            if (reconnect) void refreshAll();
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
      if (!connectedRef) void refreshAll().catch(() => {});
    }, pollWhileDisconnectedSec * 1000);

    return () => {
      dead = true;
      unsub?.();
      clearInterval(pollTimer);
    };
  };

  return {
    get loading() {
      return loading;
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
    get closeSummaries() {
      return closeSummaries;
    },
    recordCashEntry,
    refreshOrder,
    refreshAll,
    applyCloseResult,
    syncOpenShiftEntries,
    start,
  };
}