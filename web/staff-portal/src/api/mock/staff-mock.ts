import type {
  Catalog,
  ChecklistSkipAlert,
  ChecklistsToday,
  DeviceStatus,
  Handover,
  ManualTicketRequest,
  NoteRequest,
  StaffAlert,
  StaffApi,
  StaffOrder,
  StaffStatus,
  StreamHandlers,
  UnmatchedPayment,
} from "../types.ts";
import { ApiError } from "../errors.ts";
import { mockDeviceOfflineSec } from "../../config.ts";
import { createMockRepeat, mockTransferPaidMs, mockVietQr } from "./hand-sold.ts";
import { buildScenarioSeed } from "./seed.ts";
import { readChecklistFromLocation, readDemoFromLocation, resolveScenario } from "./scenarios.ts";

import catalogJson from "../../../../../shared-contracts/data/packages.json";
import { loadPrintApi } from "../index.ts";
import { createChecklistStore } from "./checklist-store.ts";
import { createShiftAddonStore } from "./shift-addon-store.ts";

const SHOP = { code: "DL01", name: "Cumulus Corner Đà Lạt" };
const REPORT_RECIPIENTS = ["Area Manager (sample)", "Shop Owner (sample)"];
const PIN_TTL_MS = 45 * 60 * 1000;
const ORDER_TTL_MS = 30 * 60 * 1000;
const QR_TTL_MS = 10 * 60 * 1000;
const MOCK_BOOTH_LOCK_MS = 5 * 60 * 1000;
const MOCK_SSE_PING_MS = 5000;
const MOCK_SSE_DRAIN_MS = 50;

export interface MockOptions {
  scenario?: string;
  /** A name of CHECKLIST_SCENARIOS. */
  checklist?: string;
  now?: () => number;
  attachWindowMock?: boolean;
}

function catalog(): Catalog {
  return catalogJson as Catalog;
}

function recomputeNeeds(o: StaffOrder): StaffOrder {
  let needsAction = false;
  let needsActionReason: StaffOrder["needsActionReason"] = null;
  if (o.status === "awaiting_cash") {
    needsAction = true;
    needsActionReason = "awaiting_cash";
  } else if (o.status === "paid_late" && !o.ticket) {
    needsAction = true;
    needsActionReason = "late_no_ticket";
  } else if (o.status === "wrong_amount" && !o.ticket) {
    needsAction = true;
    needsActionReason = "wrong_amount";
  } else if (o.status === "wrong_amount" && o.ticket && o.needsAction) {
    needsAction = true;
    needsActionReason = "wrong_amount";
  } else if (o.status === "duplicate" && o.needsAction) {
    needsAction = true;
    needsActionReason = "duplicate";
  }
  const bank = o.status === "awaiting_payment" ? (o.bank ?? null) : null;
  return { ...o, bank, needsAction, needsActionReason };
}

export function createMockStaffApi(options: MockOptions = {}): StaffApi {
  const rawNow = options.now ?? (() => Date.now());
  const scenarioName = options.scenario ?? readDemoFromLocation();
  const cfg = resolveScenario(scenarioName);
  const startedAt = rawNow();

  const cat = catalog();
  const seed = buildScenarioSeed(cfg, cat, rawNow());
  const orders = new Map<string, StaffOrder>();
  for (const o of seed.orders) orders.set(o.id, o);
  const pins = new Map<string, string>(Object.entries(seed.pins));
  let codeSeq = seed.nextCode;
  let queueSeq = seed.nextQueue;
  const unmatched = new Map<string, UnmatchedPayment>();

  const listeners = new Set<StreamHandlers>();
  const sseChunks: string[] = [];

  type DeviceState = DeviceStatus & {
    lastBeat: number | null;
    heartbeatsEnabled: boolean;
    offlineUntilMs: number | null;
  };
  const devices = new Map<string, DeviceState>();
  const mkDevice = (id: string, name: string): DeviceState => ({
    id,
    name,
    online: true,
    lastSeenAt: new Date(rawNow()).toISOString(),
    screen: "idle",
    lang: "vi",
    orderId: null,
    orderCode: null,
    build: "pos-mock",
    resetPending: false,
    lastBeat: rawNow(),
    heartbeatsEnabled: true,
    offlineUntilMs: null,
  });
  devices.set("door-1", mkDevice("door-1", "iPad cửa 1"));
  if (cfg.twoIpads) devices.set("door-2", mkDevice("door-2", "iPad cửa 2"));

  const primeDevice = (deviceId: string, order: StaffOrder | undefined, screen: DeviceState["screen"]) => {
    const d = devices.get(deviceId);
    if (!d || !order) return;
    d.screen = screen;
    d.orderId = order.id;
    d.orderCode = order.code;
  };
  if (cfg.name === "ipad-offline" || cfg.name === "two-ipads") {
    const sample = [...orders.values()].find((o) => o.status === "awaiting_payment") ?? [...orders.values()][0];
    primeDevice("door-1", sample, "payment");
    if (cfg.twoIpads) {
      const d2 = devices.get("door-2");
      if (d2) d2.screen = "package";
    }
  }

  let bankOnline = cfg.paymentOnline;
  let streamUp = cfg.streamUp;
  type TimedJob = { at: number; fn: () => void };
  const timedJobs: TimedJob[] = [];
  let lastPumpedAt = -Infinity;
  let pumping = false;

  const pump = () => {
    if (pumping) return;
    pumping = true;
    try {
      const now = rawNow();
      lastPumpedAt = now;
      timedJobs.sort((a, b) => a.at - b.at);
      while (timedJobs.length > 0 && timedJobs[0].at <= now) {
        const job = timedJobs.shift()!;
        job.fn();
      }
    } finally {
      pumping = false;
    }
  };

  const nowFn = () => {
    const n = rawNow();
    if (n > lastPumpedAt) pump();
    return n;
  };

  const schedule = (ms: number, fn: () => void) => {
    const at = rawNow() + ms;
    timedJobs.push({ at, fn });
    const delay = Math.max(0, at - rawNow());
    if (delay === 0) queueMicrotask(() => pump());
    else if (typeof setTimeout !== "undefined") setTimeout(() => pump(), delay);
  };

  const randomPin = () => String(Math.floor(100000 + Math.random() * 900000));

  const deviceSnapshot = (d: DeviceState): DeviceStatus => {
    const offlineMs = mockDeviceOfflineSec * 1000;
    const t = nowFn();
  const forcedOffline = d.offlineUntilMs != null && t < d.offlineUntilMs;
    const online =
      !forcedOffline && d.lastBeat != null && t - d.lastBeat < offlineMs;
    return {
      id: d.id,
      name: d.name,
      online,
      lastSeenAt: d.lastSeenAt,
      screen: d.screen,
      lang: d.lang,
      orderId: d.orderId,
      orderCode: d.orderCode,
      build: d.build,
      resetPending: d.resetPending,
    };
  };

  const emitDevice = (id: string) => {
    const d = devices.get(id);
    if (!d) return;
    const snap = deviceSnapshot(d);
    if (!liveStreamActive()) return;
    for (const h of listeners) h.onDevice?.(snap);
    pushSse("device", JSON.stringify(snap));
  };

  const emitOrder = (o: StaffOrder) => {
    const clean = recomputeNeeds(o);
    orders.set(clean.id, clean);
    if (!liveStreamActive()) return;
    for (const h of listeners) h.onOrder?.(clean);
    pushSse("order", JSON.stringify(clean));
  };

  const status = (): StaffStatus => ({
    queue: cfg.queue,
    paymentOnline: bankOnline,
    serverTime: new Date(nowFn()).toISOString(),
    shop: SHOP,
  });

  const emitStatus = () => {
    if (!liveStreamActive()) return;
    const s = status();
    for (const h of listeners) h.onStatus?.(s);
    pushSse("status", JSON.stringify(s));
  };

  const pushSse = (event: string, data: string) => {
    if (!liveStreamActive()) return;
    sseChunks.push(`event: ${event}\ndata: ${data}\n\n`);
  };

  const shiftAddon = createShiftAddonStore({
    shopCode: SHOP.code,
    now: nowFn,
    reportRecipients: REPORT_RECIPIENTS,
    onShiftEvent: (state) => {
      if (!liveStreamActive()) return;
      for (const h of listeners) h.onShift?.(state);
      pushSse("shift", JSON.stringify(state));
    },
    onAddonEvent: (order) => {
      if (!liveStreamActive()) return;
      for (const h of listeners) h.onAddon?.(order);
      pushSse("addon", JSON.stringify(order));
    },
    onAlertEvent: (alert) => {
      if (!liveStreamActive()) return;
      for (const h of listeners) h.onAlert?.(alert);
      pushSse("alert", JSON.stringify(alert));
    },
    schedule,
    bankOnline: () => bankOnline,
  });

  const skipAlerts: ChecklistSkipAlert[] = [];
  const checklists = createChecklistStore({
    scenario: options.checklist ?? readChecklistFromLocation(),
    shopCode: SHOP.code,
    now: nowFn,
    reportRecipients: REPORT_RECIPIENTS,
    shift: () => shiftAddon.getShiftState(),
    devices: () => [...devices.values()].map((d) => deviceSnapshot(d)),
    ordersWaiting: () =>
      [...orders.values(), ...shiftAddon.listAddons()].filter(
        (o) => o.status === "awaiting_payment" || o.status === "awaiting_cash",
      ).length,
    print: loadPrintApi,
    onChecklists: (today) => {
      if (!liveStreamActive()) return;
      for (const h of listeners) h.onChecklists?.(today);
      pushSse("checklists", JSON.stringify(today));
    },
    onSkipAlert: (alert) => {
      skipAlerts.push(alert);
      if (!liveStreamActive()) return;
      for (const h of listeners) h.onAlert?.(alert);
      pushSse("alert", JSON.stringify(alert));
    },
  });

  const putPayment = (p: UnmatchedPayment) => {
    unmatched.set(p.id, p);
    if (!liveStreamActive()) return;
    for (const h of listeners) h.onUnmatchedPayment?.(p);
    pushSse("unmatched_payment", JSON.stringify(p));
  };

  const putOrder = (o: StaffOrder) => {
    const next = recomputeNeeds(o);
    orders.set(next.id, next);
    emitOrder(next);
  };

  const conflictSeed = orders.get("conflict-cash");
  if (conflictSeed) {
    const delay = Math.max(0, new Date(conflictSeed.expiresAt).getTime() - rawNow());
    schedule(delay, () => {
      const cur = orders.get("conflict-cash");
      if (!cur || cur.status !== "awaiting_cash") return;
      const at = new Date(nowFn()).toISOString();
      putOrder({
        ...cur,
        status: "expired",
        needsAction: false,
        history: [...cur.history, { at, action: "expired", note: null, by: "staff-mock" }],
      });
    });
  }

  const nextCode = () => {
    const c = codeSeq;
    codeSeq += 1;
    return `D${c}`;
  };

  const nextQueue = () => {
    const n = `A${String(queueSeq).padStart(3, "0")}`;
    queueSeq += 1;
    return n;
  };

  const buildTicket = (o: StaffOrder, at: number): { order: StaffOrder; handover: Handover } => {
    const pin = randomPin();
    const issuedAt = new Date(at).toISOString();
    const expiresAt = new Date(at + PIN_TTL_MS).toISOString();
    const queueNumber = nextQueue();
    pins.set(o.id, pin);
    const ticket = { queueNumber, issuedAt, expiresAt };
    const order: StaffOrder = {
      ...o,
      status: o.status === "awaiting_cash" ? "paid" : o.status,
      ticket,
      history: [
        ...o.history,
        {
          at: issuedAt,
          action: "ticket_issued",
          note: null,
          by: "staff-board",
        },
      ],
    };
  if (o.status === "awaiting_cash") {
      order.history.push({
        at: issuedAt,
        action: "cash_confirmed",
        note: null,
        by: "staff-board",
      });
    }
    const handover: Handover = {
      orderId: o.id,
      code: o.code,
      queueNumber,
      pin,
      expiresAt,
    };
    return { order: recomputeNeeds(order), handover };
  };

  /** The server's rules for money that reaches an order. */
  const receive = (order: StaffOrder, money: { amountVnd: number; at: string; ref: string }) => {
    const at = new Date(nowFn()).toISOString();
    const paid = {
      ...order,
      payments: [...order.payments, money],
      history: [...order.history, { at, action: "payment" as const, note: null, by: null }],
    };
    if (order.ticket) putOrder({ ...paid, status: "duplicate", needsAction: true });
    else if (money.amountVnd !== order.amountVnd) putOrder({ ...paid, status: "wrong_amount" });
    else if (order.status === "expired" || order.status === "cancelled") {
      putOrder({ ...paid, status: "paid_late" });
    } else putOrder(buildTicket({ ...paid, status: "paid" }, nowFn()).order);
  };

  let discountHolder: string | null = null;
  const repeat = createMockRepeat(cat, nowFn, () => {
    const holder = discountHolder ? orders.get(discountHolder) : undefined;
    return holder != null && !["awaiting_payment", "expired", "cancelled"].includes(holder.status);
  });
  /** The discount moves to the new order, so an earlier unpaid one is cancelled. */
  const holdDiscount = (orderId: string) => {
    const earlier = discountHolder ? orders.get(discountHolder) : undefined;
    discountHolder = orderId;
    if (!earlier || earlier.status === "cancelled") return;
    const at = new Date(nowFn()).toISOString();
    const note = "Khách đặt lại đơn giảm giá";
    putOrder({
      ...earlier,
      status: "cancelled",
      history: [...earlier.history, { at, action: "cancelled", note, by: null }],
    });
  };

  const waitForTransfer = (id: string) => {
    schedule(mockTransferPaidMs, () => {
      const o = orders.get(id);
      if (!o?.bank || !bankOnline || !hubUp()) return;
      receive(o, { amountVnd: o.amountVnd, at: new Date(nowFn()).toISOString(), ref: `MOCK-${o.code}` });
    });
    schedule(ORDER_TTL_MS, () => {
      const o = orders.get(id);
      if (o?.status !== "awaiting_payment") return;
      const at = new Date(nowFn()).toISOString();
      putOrder({
        ...o,
        status: "expired",
        history: [...o.history, { at, action: "expired", note: null, by: null }],
      });
    });
  };

  const hubUp = () => {
    if (cfg.hubDownUntilMs == null) return true;
    const elapsed = nowFn() - startedAt;
    const grace = cfg.hubUpBeforeMs ?? 0;
    if (elapsed < grace) return true;
    if (elapsed < grace + cfg.hubDownUntilMs) return false;
    return true;
  };

  const liveStreamActive = () => streamUp && hubUp();

  const guardHub = () => {
    if (!hubUp()) throw new ApiError("network");
  };

  const guardAuth = () => {
    if (cfg.unauthorized) throw new ApiError("unauthorized");
  };

  const requireNote = (body: NoteRequest) => {
    if (!body.note?.trim()) throw new ApiError("invalid", "note required");
  };

  const tickDevices = () => {
    for (const [id, d] of devices) {
      if (d.lastBeat != null) {
        d.lastSeenAt = new Date(d.lastBeat).toISOString();
      }
      emitDevice(id);
    }
  };

  schedule(5000, function beat() {
    const t = nowFn();
    for (const d of devices.values()) {
      if (!d.heartbeatsEnabled) continue;
      if (d.offlineUntilMs != null && t < d.offlineUntilMs) continue;
      if (d.offlineUntilMs != null && t >= d.offlineUntilMs) {
        d.offlineUntilMs = null;
      }
      d.lastBeat = t;
      d.lastSeenAt = new Date(t).toISOString();
    }
    if (hubUp()) tickDevices();
    schedule(5000, beat);
  });

  if (cfg.ipadOfflineAtMs != null && cfg.ipadOnlineAtMs != null) {
    schedule(cfg.ipadOfflineAtMs, () => {
      const d = devices.get("door-1");
      if (d) {
        d.offlineUntilMs = startedAt + cfg.ipadOnlineAtMs!;
        d.lastBeat = nowFn() - mockDeviceOfflineSec * 1000 - 1000;
        emitDevice("door-1");
      }
    });
    schedule(cfg.ipadOnlineAtMs, () => {
      const d = devices.get("door-1");
      if (d) {
        d.offlineUntilMs = null;
        d.lastBeat = nowFn();
        emitDevice("door-1");
        if (d.resetPending) {
          schedule(1500, () => {
            if (!deviceSnapshot(d).online) return;
            d.resetPending = false;
            d.screen = "idle";
            d.orderId = null;
            d.orderCode = null;
            d.lastBeat = nowFn();
            emitDevice("door-1");
          });
        }
      }
    });
  }

  if (cfg.autoOrderEveryMs != null) {
    const addPaid = () => {
      const pkg = cat.packages[codeSeq % cat.packages.length];
      const id = `auto-${codeSeq}`;
      const created = nowFn();
      const o = recomputeNeeds({
        id,
        code: nextCode(),
        shopCode: SHOP.code,
        source: "ipad",
        deviceId: "door-1",
        status: "paid",
        method: "bank",
        packageId: pkg.id,
        people: 2,
        amountVnd: pkg.priceVnd,
        lang: "vi",
        zaloPhone: "0912 *** 678",
        zalo: "sent",
        createdAt: new Date(created).toISOString(),
        expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
        payments: [{ amountVnd: pkg.priceVnd, at: new Date(created).toISOString(), ref: `AUTO${codeSeq}` }],
        ticket: null,
        needsAction: false,
        needsActionReason: null,
        history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
      });
      const issued = buildTicket(o, created);
      putOrder(issued.order);
      schedule(cfg.autoOrderEveryMs!, addPaid);
    };
    schedule(cfg.autoOrderEveryMs, addPaid);
  }

  if (cfg.autoCashOrderAfterMs != null) {
    schedule(cfg.autoCashOrderAfterMs, () => {
      if (!hubUp()) return;
      const pkg = cat.packages[0];
      const created = nowFn();
      const id = `auto-cash-${created}`;
      putOrder(
        recomputeNeeds({
          id,
          code: nextCode(),
          shopCode: SHOP.code,
          source: "ipad",
          deviceId: "door-1",
          status: "awaiting_cash",
          method: "cash",
          packageId: pkg.id,
          people: 2,
          amountVnd: pkg.priceVnd,
          lang: "vi",
          zaloPhone: null,
          zalo: "none",
          createdAt: new Date(created).toISOString(),
          expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
          payments: [],
          ticket: null,
          needsAction: true,
          needsActionReason: "awaiting_cash",
          history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
        }),
      );
    });
  }

  if (cfg.hubUpBeforeMs != null && cfg.hubDownUntilMs != null) {
    schedule(cfg.hubUpBeforeMs, () => {
      for (const h of listeners) h.onDisconnect?.();
    });
    schedule(cfg.hubUpBeforeMs + cfg.hubDownUntilMs, () => {
      for (const h of listeners) h.onConnect?.();
    });
  }

  const api: StaffApi = {
    mock: true,
    async getStatus() {
      guardAuth();
      guardHub();
      return status();
    },
    async getCatalog() {
      guardAuth();
      guardHub();
      return cat;
    },
    async listOrders() {
      guardAuth();
      guardHub();
      return [...orders.values()].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    },
    async getOrder(id) {
      guardAuth();
      guardHub();
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      return o;
    },
    async confirmCash(id) {
      guardAuth();
      guardHub();
      shiftAddon.ensureOpenShiftForCash();
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      if (o.status !== "awaiting_cash") throw new ApiError("conflict");
      if (new Date(o.expiresAt).getTime() < nowFn()) throw new ApiError("conflict");
      if (cfg.conflictOnConfirmCash && id.startsWith("conflict")) {
        throw new ApiError("conflict");
      }
      const issued = buildTicket(o, nowFn());
      putOrder(issued.order);
      shiftAddon.recordTicketCash(o.id, o.amountVnd);
      return issued;
    },
    async issueTicket(id, body: NoteRequest) {
      guardAuth();
      guardHub();
      requireNote(body);
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      if (o.ticket) throw new ApiError("conflict");
      if (o.status !== "paid_late" && o.status !== "wrong_amount") {
        throw new ApiError("conflict");
      }
      const atNote = new Date(nowFn()).toISOString();
      const next = {
        ...o,
        history: [...o.history],
      };
      const issued = buildTicket(next, nowFn());
      issued.order.history.push({
        at: atNote,
        action: "ticket_issued",
        note: body.note,
        by: "staff-board",
      });
      putOrder(issued.order);
      return issued;
    },
    async resolve(id, body: NoteRequest) {
      guardAuth();
      guardHub();
      requireNote(body);
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      if (!o.needsAction) throw new ApiError("conflict");
      if (o.status !== "duplicate" && !(o.status === "wrong_amount" && o.ticket)) {
        throw new ApiError("conflict");
      }
      const next = recomputeNeeds({
        ...o,
        needsAction: false,
        history: [
          ...o.history,
          { at: new Date(nowFn()).toISOString(), action: "resolved", note: body.note, by: "staff-board" },
        ],
      });
      putOrder(next);
      return next;
    },
    async cancel(id, body: NoteRequest) {
      guardAuth();
      guardHub();
      requireNote(body);
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      if (o.ticket) throw new ApiError("conflict");
      if (o.status === "expired" || o.status === "cancelled") throw new ApiError("conflict");
      const next = recomputeNeeds({
        ...o,
        status: "cancelled",
        history: [
          ...o.history,
          { at: new Date(nowFn()).toISOString(), action: "cancelled", note: body.note, by: "staff-board" },
        ],
      });
      putOrder(next);
      return next;
    },
    async revealPin(id) {
      guardAuth();
      guardHub();
      const o = orders.get(id);
      if (!o?.ticket) throw new ApiError("conflict");
      const pin = pins.get(id);
      if (!pin) throw new ApiError("conflict");
      const at = new Date(nowFn()).toISOString();
      putOrder({
        ...o,
        history: [...o.history, { at, action: "pin_revealed", note: null, by: "staff-board" }],
      });
      return {
        orderId: o.id,
        code: o.code,
        queueNumber: o.ticket.queueNumber,
        pin,
        expiresAt: o.ticket.expiresAt,
      };
    },
    async reopenTicket(id, body: NoteRequest) {
      guardAuth();
      guardHub();
      requireNote(body);
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      shiftAddon.ensureOpenShiftForCash();
      if (!o.ticket?.usedAt) throw new ApiError("conflict");
      const at = new Date(nowFn()).toISOString();
      const ticket = {
        ...o.ticket,
        expiresAt: new Date(nowFn() + PIN_TTL_MS).toISOString(),
        usedAt: null,
        usedByBooth: null,
      };
      const pin = randomPin();
      pins.set(id, pin);
      const by = shiftAddon.getShiftState().shift?.staffName ?? null;
      const order: StaffOrder = {
        ...o,
        ticket,
        history: [...o.history, { at, action: "ticket_reopened", note: body.note, by }],
      };
      putOrder(order);
      const { queueNumber, expiresAt } = ticket;
      return { order, handover: { orderId: id, code: o.code, queueNumber, pin, expiresAt } };
    },
    async repeatOffer(code: string) {
      guardAuth();
      guardHub();
      return repeat.offer(code);
    },
    async createManualTicket(body: ManualTicketRequest) {
      guardAuth();
      guardHub();
      const method = body.method ?? "cash";
      if (method === "bank" && !bankOnline) {
        throw new ApiError("network", undefined, "payment_offline");
      }
      const pkg = cat.packages.find((p) => p.id === body.packageId);
      if (!pkg) throw new ApiError("invalid");
      if (body.repeatCode) repeat.check(body.repeatCode);
      if (method === "cash") shiftAddon.ensureOpenShiftForCash();
      const created = nowFn();
      const id = `manual-${codeSeq}`;
      if (body.repeatCode) holdDiscount(id);
      const amountVnd = body.repeatCode ? repeat.price(pkg.priceVnd) : pkg.priceVnd;
      const code = nextCode();
      const transferNote = `${code} Cumulus`;
      const o: StaffOrder = recomputeNeeds({
        id,
        code,
        shopCode: SHOP.code,
        source: "manual",
        deviceId: null,
        status: method === "bank" ? "awaiting_payment" : "paid",
        method,
        packageId: pkg.id,
        people: body.people,
        amountVnd,
        discountVnd: pkg.priceVnd - amountVnd,
        lang: "vi",
        zaloPhone: null,
        zalo: "none",
        createdAt: new Date(created).toISOString(),
        expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
        bank:
          method === "bank"
            ? {
                qrPayload: mockVietQr(amountVnd, transferNote),
                transferNote,
                expiresAt: new Date(created + QR_TTL_MS).toISOString(),
              }
            : null,
        payments: [],
        ticket: null,
        needsAction: false,
        needsActionReason: null,
        history: [
          { at: new Date(created).toISOString(), action: "created", note: body.note, by: "staff-board" },
        ],
      });
      if (method === "bank") {
        putOrder(o);
        waitForTransfer(id);
        return { order: o, handover: null };
      }
      const issued = buildTicket(o, created);
      putOrder(issued.order);
      shiftAddon.recordManualCash(o.id, amountVnd);
      return issued;
    },
    async getShift() {
      guardAuth();
      guardHub();
      return shiftAddon.getShiftState();
    },
    async openShift(body) {
      guardAuth();
      guardHub();
      return shiftAddon.openShift(body.staffName, body.openingAmountVnd);
    },
    async closeShift(body) {
      guardAuth();
      guardHub();
      return shiftAddon.closeShift(body.countedAmountVnd, body.note);
    },
    async listShifts(day) {
      guardAuth();
      guardHub();
      return shiftAddon.listShifts(day);
    },
    async listAlerts(day) {
      guardAuth();
      guardHub();
      return [...shiftAddon.listAlerts(day), ...skipAlerts];
    },
    async listAddons(day) {
      guardAuth();
      guardHub();
      return shiftAddon.listAddons(day);
    },
    async confirmAddonCash(id) {
      guardAuth();
      guardHub();
      return shiftAddon.confirmAddonCash(id);
    },
    async showAddonQr(id) {
      guardAuth();
      guardHub();
      return shiftAddon.showAddonQr(id);
    },
    async cancelAddon(id, body) {
      guardAuth();
      guardHub();
      if (!body.reason?.trim()) throw new ApiError("invalid");
      return shiftAddon.cancelAddon(id, body.reason);
    },
    async listUnmatchedPayments() {
      guardAuth();
      guardHub();
      return [...unmatched.values()];
    },
    async resolvePayment(id, body) {
      guardAuth();
      guardHub();
      requireNote(body);
      const p = unmatched.get(id);
      if (!p) throw new ApiError("notFound");
      if (p.resolvedAt) throw new ApiError("conflict");
      const at = new Date(nowFn()).toISOString();
      const wanted = body.orderCode?.trim().toUpperCase() ?? null;
      const order = [...orders.values()].find((o) => o.code === wanted);
      if (wanted && !order) throw new ApiError("notFound");
      if (order) receive(order, { amountVnd: p.amountVnd, at: p.at, ref: p.ref });
      const done = {
        ...p,
        resolvedAt: at,
        resolveNote: body.note,
        resolvedCode: order?.code ?? null,
      };
      putPayment(done);
      return done;
    },
    async getChecklists() {
      guardAuth();
      guardHub();
      return checklists.today();
    },
    async getChecklist(kind) {
      guardAuth();
      guardHub();
      return checklists.get(kind);
    },
    async tickChecklistItem(kind, body) {
      guardAuth();
      guardHub();
      return checklists.tick(kind, body.key, body.done);
    },
    async skipChecklistItem(kind, body) {
      guardAuth();
      guardHub();
      return checklists.skip(kind, body.key, body.staffName, body.note);
    },
    async finishChecklist(kind, staffName) {
      guardAuth();
      guardHub();
      return checklists.finish(kind, staffName);
    },
    async restartChecklist(kind) {
      guardAuth();
      guardHub();
      return checklists.restart(kind);
    },
    async listDevices() {
      guardAuth();
      guardHub();
      return [...devices.values()].map((d) => deviceSnapshot(d));
    },
    async resetDevice(id) {
      guardAuth();
      guardHub();
      const d = devices.get(id);
      if (!d) throw new ApiError("notFound");
      d.resetPending = true;
      emitDevice(id);
      const finishWhenOnline = () => {
        if (!deviceSnapshot(d).online) {
          schedule(200, finishWhenOnline);
          return;
        }
        schedule(1500, () => {
          if (!deviceSnapshot(d).online) {
            finishWhenOnline();
            return;
          }
          d.resetPending = false;
          d.screen = "idle";
          d.orderId = null;
          d.orderCode = null;
          d.lastBeat = nowFn();
          emitDevice(id);
        });
      };
      finishWhenOnline();
    },
    subscribe(handlers) {
      listeners.add(handlers);
      if (!hubUp() || !streamUp) handlers.onDisconnect?.();
      else handlers.onConnect?.();

      const ping = () => {
        if (liveStreamActive()) {
          sseChunks.push(`: ping\n\n`);
        }
        schedule(MOCK_SSE_PING_MS, ping);
      };
      schedule(MOCK_SSE_PING_MS, ping);

      const drain = () => {
        while (sseChunks.length > 0) {
          const chunk = sseChunks.shift()!;
          const blocks = chunk.split("\n\n").filter(Boolean);
          for (const block of blocks) {
            if (block.startsWith(":")) continue;
            const lines = block.split("\n");
            let event = "message";
            let data = "";
            for (const line of lines) {
              if (line.startsWith("event:")) event = line.slice(6).trim();
              if (line.startsWith("data:")) data = line.slice(5).trimStart();
            }
            if (event === "order" && data) handlers.onOrder?.(JSON.parse(data) as StaffOrder);
            if (event === "device" && data) handlers.onDevice?.(JSON.parse(data) as DeviceStatus);
            if (event === "status" && data) handlers.onStatus?.(JSON.parse(data) as StaffStatus);
            if (event === "catalog") handlers.onCatalog?.();
            if (event === "shift" && data) {
              handlers.onShift?.(JSON.parse(data) as import("../types.ts").ShiftState);
            }
            if (event === "addon" && data) {
              handlers.onAddon?.(JSON.parse(data) as import("../types.ts").AddonOrder);
            }
            if (event === "alert" && data) {
              handlers.onAlert?.(JSON.parse(data) as StaffAlert);
            }
            if (event === "checklists" && data) {
              handlers.onChecklists?.(JSON.parse(data) as ChecklistsToday);
            }
            if (event === "unmatched_payment" && data) {
              handlers.onUnmatchedPayment?.(JSON.parse(data) as UnmatchedPayment);
            }
          }
        }
        schedule(MOCK_SSE_DRAIN_MS, drain);
      };
      schedule(MOCK_SSE_DRAIN_MS, drain);

      if (hubUp()) {
        emitStatus();
        for (const id of devices.keys()) emitDevice(id);
        handlers.onShift?.(shiftAddon.getShiftState());
      }

      return () => {
        listeners.delete(handlers);
      };
    },
  };

  if (options.attachWindowMock !== false && typeof window !== "undefined") {
    (window as unknown as { __staffMock?: unknown }).__staffMock = {
      setBankOnline() {
        bankOnline = !bankOnline;
        emitStatus();
      },
      setStreamUp() {
        streamUp = !streamUp;
        if (streamUp) handlersConnect();
        else handlersDisconnect();
      },
      addCashOrder() {
        const pkg = cat.packages[0];
        const created = nowFn();
        putOrder(
          recomputeNeeds({
            id: `panel-cash-${created}`,
            code: nextCode(),
            shopCode: SHOP.code,
            source: "ipad",
            deviceId: "door-1",
            status: "awaiting_cash",
            method: "cash",
            packageId: pkg.id,
            people: 2,
            amountVnd: pkg.priceVnd,
            lang: "vi",
            zaloPhone: null,
            zalo: "none",
            createdAt: new Date(created).toISOString(),
            expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
            payments: [],
            ticket: null,
            needsAction: true,
            needsActionReason: "awaiting_cash",
            history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
          }),
        );
      },
      addPaidOrder() {
        const pkg = cat.packages[0];
        const created = nowFn();
        const o = recomputeNeeds({
          id: `panel-${created}`,
          code: nextCode(),
          shopCode: SHOP.code,
          source: "ipad",
          deviceId: "door-1",
          status: "paid",
          method: "bank",
          packageId: pkg.id,
          people: 2,
          amountVnd: pkg.priceVnd,
          lang: "vi",
          zaloPhone: "0912 *** 678",
          zalo: "sent",
          createdAt: new Date(created).toISOString(),
          expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
          payments: [
            { amountVnd: pkg.priceVnd, at: new Date(created).toISOString(), ref: `PNL${created}` },
          ],
          ticket: null,
          needsAction: false,
          needsActionReason: null,
          history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
        });
        const issued = buildTicket(o, created);
        putOrder(issued.order);
      },
      addLatePayment() {
        const pkg = cat.packages[1];
        const created = nowFn();
        putOrder(
          recomputeNeeds({
            id: `panel-late-${created}`,
            code: nextCode(),
            shopCode: SHOP.code,
            source: "ipad",
            deviceId: "door-1",
            status: "paid_late",
            method: "bank",
            packageId: pkg.id,
            people: 2,
            amountVnd: pkg.priceVnd,
            lang: "vi",
            zaloPhone: null,
            zalo: "none",
            createdAt: new Date(created).toISOString(),
            expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
            payments: [{ amountVnd: pkg.priceVnd, at: new Date(created).toISOString(), ref: `L${created}` }],
            ticket: null,
            needsAction: true,
            needsActionReason: "late_no_ticket",
            history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
          }),
        );
      },
      addWrongAmount() {
        const pkg = cat.packages[3] ?? cat.packages[0];
        const created = nowFn();
        const paid = pkg.priceVnd - 10_000;
        putOrder(
          recomputeNeeds({
            id: `panel-wrong-${created}`,
            code: nextCode(),
            shopCode: SHOP.code,
            source: "ipad",
            deviceId: "door-1",
            status: "wrong_amount",
            method: "bank",
            packageId: pkg.id,
            people: 2,
            amountVnd: pkg.priceVnd,
            lang: "vi",
            zaloPhone: null,
            zalo: "none",
            createdAt: new Date(created).toISOString(),
            expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
            payments: [{ amountVnd: paid, at: new Date(created).toISOString(), ref: `W${created}` }],
            ticket: null,
            needsAction: true,
            needsActionReason: "wrong_amount",
            history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
          }),
        );
      },
      addDuplicatePayment() {
        const pkg = cat.packages[4] ?? cat.packages[0];
        const created = nowFn();
        putOrder(
          recomputeNeeds({
            id: `panel-dup-${created}`,
            code: nextCode(),
            shopCode: SHOP.code,
            source: "ipad",
            deviceId: "door-1",
            status: "duplicate",
            method: "bank",
            packageId: pkg.id,
            people: 2,
            amountVnd: pkg.priceVnd,
            lang: "vi",
            zaloPhone: null,
            zalo: "none",
            createdAt: new Date(created).toISOString(),
            expiresAt: new Date(created + ORDER_TTL_MS).toISOString(),
            payments: [
              { amountVnd: pkg.priceVnd, at: new Date(created).toISOString(), ref: `D1${created}` },
              { amountVnd: pkg.priceVnd, at: new Date(created + 1000).toISOString(), ref: `D2${created}` },
            ],
            ticket: {
              queueNumber: nextQueue(),
              issuedAt: new Date(created).toISOString(),
              expiresAt: new Date(created + PIN_TTL_MS).toISOString(),
            },
            needsAction: true,
            needsActionReason: "duplicate",
            history: [{ at: new Date(created).toISOString(), action: "created", note: null, by: null }],
          }),
        );
      },
      /** Money for the newest hand-sold transfer that still waits, right or 10.000đ short. */
      payTransfer(short = "") {
        const o = [...orders.values()].filter((x) => x.bank).at(-1);
        if (!o) return;
        const amountVnd = short ? o.amountVnd - 10_000 : o.amountVnd;
        receive(o, { amountVnd, at: new Date(nowFn()).toISOString(), ref: `PNL-${o.code}-${o.payments.length}` });
      },
      setDeviceOffline(deviceId = "door-1") {
        const d = devices.get(deviceId);
        if (!d) return;
        d.offlineUntilMs = nowFn() + 60_000;
        d.lastBeat = nowFn() - mockDeviceOfflineSec * 1000 - 1000;
        emitDevice(deviceId);
      },
      setDeviceOnline(deviceId = "door-1") {
        const d = devices.get(deviceId);
        if (!d) return;
        d.offlineUntilMs = null;
        d.lastBeat = nowFn();
        emitDevice(deviceId);
      },
      setDeviceScreen(screenName: string) {
        const d = devices.get("door-1");
        if (!d || !screenName) return;
        d.screen = screenName as DeviceState["screen"];
        emitDevice("door-1");
      },
      setHeartbeats(enabled: boolean) {
        for (const d of devices.values()) d.heartbeatsEnabled = enabled;
        tickDevices();
      },
      addAddonPrint() {
        shiftAddon.createAddon("extra_print");
      },
      addAddonDigital() {
        shiftAddon.createAddon("digital_upgrade");
      },
      addReshoot() {
        shiftAddon.createAddon("reshoot_3");
      },
      addUnmatchedPayment() {
        const created = nowFn();
        putPayment({
          id: `panel-payment-${created}`,
          provider: "mock",
          ref: `U${created}`,
          amountVnd: cat.packages[0].priceVnd,
          note: "NGUYEN VAN A chuyen tien",
          at: new Date(created).toISOString(),
          reason: "no_order",
          suggestedCode: null,
          resolvedAt: null,
          resolveNote: null,
          resolvedCode: null,
        });
      },
      lockBooth() {
        const lock = {
          boothNumber: 1,
          lockedUntil: new Date(nowFn() + MOCK_BOOTH_LOCK_MS).toISOString(),
        };
        for (const h of listeners) h.onBoothLock?.(lock);
      },
      setInternet() {
        checklists.shop.internet = !checklists.shop.internet;
      },
      setUploader() {
        checklists.shop.uploader = !checklists.shop.uploader;
      },
      setPhotosWaiting() {
        checklists.shop.photosWaiting = checklists.shop.photosWaiting > 0 ? 0 : 3;
      },
      setBoothBusy() {
        const [first] = checklists.shop.booths;
        checklists.shop.busyBooths = checklists.shop.busyBooths.length > 0 ? [] : [first!];
      },
      getCashEntries() {
        return shiftAddon.getShiftState().entries;
      },
      scenario: scenarioName,
    };
    function handlersConnect() {
      for (const h of listeners) h.onConnect?.();
    }
    function handlersDisconnect() {
      for (const h of listeners) h.onDisconnect?.();
    }
  }

  return api;
}