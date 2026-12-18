import { ApiError, loadStaffApi, staffApiBase } from "../api/index.ts";
import type { Catalog, DeviceStatus, StaffOrder, StaffStatus } from "../api/types.ts";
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
}

export type Board = BoardSnapshot & {
  refreshOrder: (id: string) => Promise<void>;
  refreshAll: () => Promise<boolean>;
  start: () => () => void;
};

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

  let apiRef: Awaited<ReturnType<typeof loadStaffApi>> | null = null;
  let connectedRef = false;
  let hadLiveConnectRef = false;

  const touch = () => {
    lastUpdateAt = now();
  };

  const refreshAll = async (): Promise<boolean> => {
    const api = apiRef;
    if (!api) return true;
    try {
      const [st, cat, ords, devs] = await Promise.all([
        api.getStatus(),
        api.getCatalog(),
        api.listOrders(),
        api.listDevices(),
      ]);
      syncServerTime(st.serverTime);
      status = st;
      catalog = cat;
      orders = ords;
      devices = devs;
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
    refreshOrder,
    refreshAll,
    start,
  };
}