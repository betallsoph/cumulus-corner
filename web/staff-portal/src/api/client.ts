import type {
  AddonOrder,
  BoothLock,
  CancelAddonRequest,
  Catalog,
  Checklist,
  ChecklistKind,
  ChecklistsToday,
  CloseShiftRequest,
  DeviceStatus,
  Handover,
  ManualTicketResponse,
  OpenShiftRequest,
  OrderHandoverResponse,
  RepeatOffer,
  ResolvePaymentRequest,
  Shift,
  ShiftCloseResult,
  ShiftState,
  StaffAlert,
  StaffApi,
  StaffOrder,
  StaffStatus,
  StreamHandlers,
  UnmatchedPayment,
} from "./types.ts";
import { jsonRequest, postJson } from "./http.ts";
import { openLiveChannel } from "./live.ts";

export function httpStaffApi(base: string): StaffApi {
  const root = base.replace(/\/+$/, "");
  const change = (kind: ChecklistKind, what: "tick" | "skip" | "finish" | "restart", body: unknown) =>
    postJson<Checklist>(`${root}/checklists/${kind}/${what}`, body);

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
    reopenTicket: (id, body) =>
      postJson<OrderHandoverResponse>(`${root}/orders/${encodeURIComponent(id)}/reopen-ticket`, body),
    repeatOffer: (code) => postJson<RepeatOffer>(`${root}/repeat-offers`, { code }),
    createManualTicket: (body) => postJson<ManualTicketResponse>(`${root}/tickets`, body),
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
      const body = await jsonRequest<{ alerts: StaffAlert[] }>(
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
    showAddonQr: (id) =>
      jsonRequest<AddonOrder>(
        `${root}/addons/${encodeURIComponent(id)}/show-qr`,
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
    getChecklists: () => jsonRequest<ChecklistsToday>(`${root}/checklists`),
    getChecklist: (kind) => jsonRequest<Checklist>(`${root}/checklists/${kind}`),
    tickChecklistItem: (kind, body) => change(kind, "tick", body),
    skipChecklistItem: (kind, body) => change(kind, "skip", body),
    finishChecklist: (kind, staffName) => change(kind, "finish", { staffName }),
    restartChecklist: (kind) => change(kind, "restart", {}),
    subscribe: (handlers: StreamHandlers) =>
      openLiveChannel(`${root}/events`, {
        onConnect: handlers.onConnect,
        onDisconnect: handlers.onDisconnect,
        onEvent(event, data) {
          switch (event) {
            case "order":
              return handlers.onOrder?.(data as StaffOrder);
            case "device":
              return handlers.onDevice?.(data as DeviceStatus);
            case "status":
              return handlers.onStatus?.(data as StaffStatus);
            case "catalog":
              return handlers.onCatalog?.();
            case "shift":
              return handlers.onShift?.(data as ShiftState);
            case "addon":
              return handlers.onAddon?.(data as AddonOrder);
            case "alert":
              return handlers.onAlert?.(data as StaffAlert);
            case "unmatched_payment":
              return handlers.onUnmatchedPayment?.(data as UnmatchedPayment);
            case "booth_lock":
              return handlers.onBoothLock?.(data as BoothLock);
            case "checklists":
              return handlers.onChecklists?.(data as ChecklistsToday);
          }
        },
      }),
  };
}
