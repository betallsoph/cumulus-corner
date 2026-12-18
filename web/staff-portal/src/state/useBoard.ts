import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, loadStaffApi, staffApiBase } from "../api/index.ts";
import type { DeviceStatus, StaffOrder, StaffStatus } from "../api/types.ts";
import { syncServerTime, now } from "../clock.ts";
import { pollWhileDisconnectedSec } from "../config.ts";
import type { Catalog } from "../api/types.ts";

export interface BoardState {
  loading: boolean;
  unauthorized: boolean;
  status: StaffStatus | null;
  catalog: Catalog | null;
  orders: StaffOrder[];
  devices: DeviceStatus[];
  connected: boolean;
  lastUpdateAt: Date | null;
  mock: boolean;
  refreshOrder: (id: string) => Promise<void>;
  refreshAll: () => Promise<boolean>;
}

export function useBoard(): BoardState {
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [status, setStatus] = useState<StaffStatus | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [devices, setDevices] = useState<DeviceStatus[]>([]);
  const [connected, setConnected] = useState(false);
  const [lastUpdateAt, setLastUpdateAt] = useState<Date | null>(null);
  const [mock, setMock] = useState(!staffApiBase());
  const apiRef = useRef<Awaited<ReturnType<typeof loadStaffApi>> | null>(null);
  const connectedRef = useRef(false);
  const hadLiveConnectRef = useRef(false);

  const touch = useCallback(() => setLastUpdateAt(now()), []);

  const refreshAll = useCallback(async (): Promise<boolean> => {
    const api = apiRef.current;
    if (!api) return true;
    try {
      const [st, cat, ords, devs] = await Promise.all([
        api.getStatus(),
        api.getCatalog(),
        api.listOrders(),
        api.listDevices(),
      ]);
      syncServerTime(st.serverTime);
      setStatus(st);
      setCatalog(cat);
      setOrders(ords);
      setDevices(devs);
      touch();
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.kind === "unauthorized") {
        setUnauthorized(true);
        setLoading(false);
        return false;
      }
      if (e instanceof ApiError && e.kind === "network") {
        setConnected(false);
        return true;
      }
      return true;
    }
  }, [touch]);

  const refreshOrder = useCallback(async (id: string) => {
    const api = apiRef.current;
    if (!api) return;
    let o: StaffOrder;
    try {
      o = await api.getOrder(id);
    } catch (e) {
      if (e instanceof ApiError && e.kind === "unauthorized") setUnauthorized(true);
      if (e instanceof ApiError && e.kind === "notFound") await refreshAll();
      throw e;
    }
    setOrders((prev) => {
      const idx = prev.findIndex((x) => x.id === id);
      if (idx < 0) return [o, ...prev];
      const next = [...prev];
      next[idx] = o;
      return next;
    });
    touch();
  }, [touch, refreshAll]);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let dead = false;

    void (async () => {
      try {
        const api = await loadStaffApi();
        if (dead) return;
        apiRef.current = api;
        setMock(api.mock);
        const ok = await refreshAll();
        if (dead) return;
        setLoading(false);
        if (!ok) return;
        unsub = api.subscribe({
          onStatus: (s) => {
            syncServerTime(s.serverTime);
            setStatus(s);
            touch();
          },
          onOrder: (o) => {
            setOrders((prev) => {
              const idx = prev.findIndex((x) => x.id === o.id);
              if (idx < 0) return [o, ...prev];
              const next = [...prev];
              next[idx] = o;
              return next;
            });
            touch();
          },
          onDevice: (d) => {
            setDevices((prev) => {
              const idx = prev.findIndex((x) => x.id === d.id);
              if (idx < 0) return [...prev, d];
              const next = [...prev];
              next[idx] = d;
              return next;
            });
            touch();
          },
          onCatalog: () => void refreshAll(),
          onConnect: () => {
            const reconnect = hadLiveConnectRef.current;
            connectedRef.current = true;
            hadLiveConnectRef.current = true;
            setConnected(true);
            if (reconnect) void refreshAll();
          },
          onDisconnect: () => {
            connectedRef.current = false;
            setConnected(false);
          },
        });
      } catch (e) {
        if (e instanceof ApiError && e.kind === "unauthorized") setUnauthorized(true);
        setLoading(false);
      }
    })();

    const pollTimer = setInterval(() => {
      if (!connectedRef.current) void refreshAll().catch(() => {});
    }, pollWhileDisconnectedSec * 1000);

    return () => {
      dead = true;
      unsub?.();
      clearInterval(pollTimer);
    };
  }, [refreshAll, touch]);

  return {
    loading,
    unauthorized,
    status,
    catalog,
    orders,
    devices,
    connected,
    lastUpdateAt,
    mock,
    refreshOrder,
    refreshAll,
  };
}