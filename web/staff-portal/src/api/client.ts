import type {
  AddonOrder,
  BoothLock,
  CancelAddonRequest,
  Catalog,
  CloseShiftRequest,
  DeviceStatus,
  DiscrepancyAlert,
  Handover,
  OpenShiftRequest,
  OrderHandoverResponse,
  ResolvePaymentRequest,
  Shift,
  ShiftCloseResult,
  ShiftState,
  StaffApi,
  StaffOrder,
  StaffStatus,
  StreamHandlers,
  UnmatchedPayment,
} from "./types.ts";
import { ApiError, apiErrorFromResponse } from "./errors.ts";
import { createSseParser } from "./sse.ts";
import { readDeviceKey } from "../storage.ts";
import { reconnectBackoffSec, streamSilenceSec } from "../config.ts";

const REQUEST_TIMEOUT_MS = 8000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    throw new ApiError("network");
  } finally {
    clearTimeout(timer);
  }
}

function authHeaders(): Record<string, string> {
  const key = readDeviceKey();
  const h: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  };
  if (key) h.authorization = `Device ${key}`;
  return h;
}

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithTimeout(url, {
    ...init,
    headers: { ...authHeaders(), ...(init?.headers as Record<string, string>) },
  });
  if (!res.ok) throw await apiErrorFromResponse(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export function httpStaffApi(base: string): StaffApi {
  const root = base.replace(/\/+$/, "");

  return {
    mock: false,
    getStatus: () => jsonRequest<StaffStatus>(`${root}/status`),
    getCatalog: () => jsonRequest<Catalog>(`${root}/catalog`),
    listOrders: async (day?: string) => {
      const q = day ? `?day=${encodeURIComponent(day)}` : "";
      const body = await jsonRequest<{ orders: StaffOrder[] }>(`${root}/orders${q}`);
      return body.orders;
    },
    getOrder: (id) =>
      jsonRequest<StaffOrder>(`${root}/orders/${encodeURIComponent(id)}`),
    confirmCash: (id) =>
      jsonRequest<OrderHandoverResponse>(
        `${root}/orders/${encodeURIComponent(id)}/confirm-cash`,
        { method: "POST", body: "{}" },
      ),
    issueTicket: (id, body) =>
      jsonRequest<OrderHandoverResponse>(
        `${root}/orders/${encodeURIComponent(id)}/issue-ticket`,
        { method: "POST", body: JSON.stringify(body) },
      ),
    resolve: (id, body) =>
      jsonRequest<StaffOrder>(
        `${root}/orders/${encodeURIComponent(id)}/resolve`,
        { method: "POST", body: JSON.stringify(body) },
      ),
    cancel: (id, body) =>
      jsonRequest<StaffOrder>(
        `${root}/orders/${encodeURIComponent(id)}/cancel`,
        { method: "POST", body: JSON.stringify(body) },
      ),
    revealPin: (id) =>
      jsonRequest<Handover>(
        `${root}/orders/${encodeURIComponent(id)}/reveal-pin`,
        { method: "POST", body: "{}" },
      ),
    createManualTicket: (body) =>
      jsonRequest<OrderHandoverResponse>(`${root}/tickets`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    listDevices: async () => {
      const body = await jsonRequest<{ devices: DeviceStatus[] }>(`${root}/devices`);
      return body.devices;
    },
    resetDevice: (id) =>
      jsonRequest<void>(`${root}/devices/${encodeURIComponent(id)}/reset`, {
        method: "POST",
        body: "{}",
      }),
    getShift: () => jsonRequest<ShiftState>(`${root}/shift`),
    openShift: (body: OpenShiftRequest) =>
      jsonRequest<Shift>(`${root}/shift/open`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    closeShift: (body: CloseShiftRequest) =>
      jsonRequest<ShiftCloseResult>(`${root}/shift/close`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    listShifts: async (day?: string) => {
      const q = day ? `?day=${encodeURIComponent(day)}` : "";
      const body = await jsonRequest<{ shifts: Shift[] }>(`${root}/shifts${q}`);
      return body.shifts;
    },
    listAlerts: async (day?: string) => {
      const q = day ? `?day=${encodeURIComponent(day)}` : "";
      const body = await jsonRequest<{ alerts: DiscrepancyAlert[] }>(
        `${root}/alerts${q}`,
      );
      return body.alerts;
    },
    listAddons: async (day?: string) => {
      const q = day ? `?day=${encodeURIComponent(day)}` : "";
      const body = await jsonRequest<{ orders: AddonOrder[] }>(`${root}/addons${q}`);
      return body.orders;
    },
    confirmAddonCash: (id) =>
      jsonRequest<AddonOrder>(
        `${root}/addons/${encodeURIComponent(id)}/confirm-cash`,
        { method: "POST", body: "{}" },
      ),
    cancelAddon: (id, body: CancelAddonRequest) =>
      jsonRequest<AddonOrder>(
        `${root}/addons/${encodeURIComponent(id)}/cancel`,
        { method: "POST", body: JSON.stringify(body) },
      ),
    listUnmatchedPayments: async (day?: string) => {
      const q = day ? `?day=${encodeURIComponent(day)}` : "";
      const body = await jsonRequest<{ payments: UnmatchedPayment[] }>(
        `${root}/unmatched-payments${q}`,
      );
      return body.payments;
    },
    resolvePayment: (id, body: ResolvePaymentRequest) =>
      jsonRequest<UnmatchedPayment>(
        `${root}/unmatched-payments/${encodeURIComponent(id)}/resolve`,
        { method: "POST", body: JSON.stringify(body) },
      ),
    subscribe(handlers: StreamHandlers) {
      let stopped = false;
      let attempt = 0;
      let connecting = false;
      let silenceReconnect = false;
      let silenceTimer: ReturnType<typeof setTimeout> | undefined;
      let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
      let streamAbort: AbortController | undefined;

      const resetSilence = () => {
        if (silenceTimer) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          silenceReconnect = true;
          handlers.onDisconnect?.();
          connecting = false;
          void streamAbort?.abort();
          if (stopped) return;
          const delay = reconnectBackoffSec[0] * 1000;
          attempt = 1;
          setTimeout(() => {
            void connect();
          }, delay);
        }, streamSilenceSec * 1000);
      };

      const parser = createSseParser((ev) => {
        resetSilence();
        if (ev.event === "order") {
          try {
            handlers.onOrder?.(JSON.parse(ev.data) as StaffOrder);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "device") {
          try {
            handlers.onDevice?.(JSON.parse(ev.data) as DeviceStatus);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "status") {
          try {
            handlers.onStatus?.(JSON.parse(ev.data) as StaffStatus);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "catalog") {
          handlers.onCatalog?.();
        } else if (ev.event === "shift") {
          try {
            handlers.onShift?.(JSON.parse(ev.data) as ShiftState);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "addon") {
          try {
            handlers.onAddon?.(JSON.parse(ev.data) as AddonOrder);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "alert") {
          try {
            handlers.onAlert?.(JSON.parse(ev.data) as DiscrepancyAlert);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "unmatched_payment") {
          try {
            handlers.onUnmatchedPayment?.(JSON.parse(ev.data) as UnmatchedPayment);
          } catch {
            /* ignore */
          }
        } else if (ev.event === "booth_lock") {
          try {
            handlers.onBoothLock?.(JSON.parse(ev.data) as BoothLock);
          } catch {
            /* ignore */
          }
        }
      });

      const connect = async () => {
        if (stopped || connecting) return;
        connecting = true;
        silenceReconnect = false;
        try {
          if (reader) {
            try {
              await reader.cancel();
            } catch {
              /* ignore */
            }
          }
          streamAbort = new AbortController();
          const res = await fetch(`${root}/events`, {
            headers: { ...authHeaders(), accept: "text/event-stream" },
            signal: streamAbort.signal,
          });
          if (!res.ok || !res.body) throw new Error("sse failed");
          handlers.onConnect?.();
          attempt = 0;
          reader = res.body.getReader();
          const decoder = new TextDecoder();
          resetSilence();
          while (!stopped) {
            const { done, value } = await reader.read();
            if (done) break;
            resetSilence();
            parser.feed(decoder.decode(value, { stream: true }));
          }
          throw new Error("stream ended");
        } catch {
          if (silenceReconnect) return;
          handlers.onDisconnect?.();
          if (stopped) return;
          const idx = Math.min(attempt, reconnectBackoffSec.length - 1);
          const delay = reconnectBackoffSec[idx] * 1000;
          attempt += 1;
          setTimeout(() => void connect(), delay);
        } finally {
          connecting = false;
        }
      };

      void connect();
      return () => {
        stopped = true;
        if (silenceTimer) clearTimeout(silenceTimer);
        streamAbort?.abort();
        void reader?.cancel().catch(() => {});
        handlers.onDisconnect?.();
      };
    },
  };
}