import type {
  Catalog,
  CreateOrderRequest,
  Heartbeat,
  Order,
  OrderStatus,
  PosApi,
  PosStatus,
  StreamHandlers,
} from "../types.ts";
import { ApiError } from "../errors.ts";
import {
  readDemoFromLocation,
  resolveScenario,
  type ScenarioConfig,
} from "./scenarios.ts";

import catalogJson from "../../../../../../shared-contracts/data/packages.json";

const MOCK_QR = "MAU THU - KHONG CHUYEN TIEN";
const ORDER_ORDER_TTL_MS = 30 * 60 * 1000;
const PIN_TTL_MS = 45 * 60 * 1000;

export interface MockOptions {
  scenario?: string;
  now?: () => number;
  attachWindowMock?: boolean;
}

export function createMockPosApi(options: MockOptions = {}): PosApi {
  const nowFn = options.now ?? (() => Date.now());
  let cfg = resolveScenario(options.scenario ?? readDemoFromLocation());
  const startedAt = nowFn();

  const orders = new Map<string, Order>();
  const listeners = new Set<StreamHandlers>();
  const heartbeats: Heartbeat[] = [];
  let codeSeq = 417;
  let queueSeq = 21;
  let hubForced = true;
  let streamForced = cfg.streamUp;
  let bankOnline = cfg.paymentOnline;
  let queue = cfg.queue;

  const timers: ReturnType<typeof setTimeout>[] = [];
  const schedule = (ms: number, fn: () => void) => {
    const t = setTimeout(fn, ms);
    timers.push(t);
    return t;
  };

  const catalog = (): Catalog => catalogJson as Catalog;

  const isHubUp = () => {
    if (!hubForced) return false;
    if (cfg.hubDownUntilMs != null && nowFn() - startedAt < cfg.hubDownUntilMs) {
      return false;
    }
    if (cfg.hubDropAfterMs != null && cfg.hubRestoreAfterMs != null) {
      const t = nowFn() - startedAt;
      if (t >= cfg.hubDropAfterMs && t < cfg.hubRestoreAfterMs) return false;
    }
    return true;
  };

  const status = (): PosStatus => ({
    queue,
    paymentOnline: bankOnline,
    serverTime: new Date(nowFn()).toISOString(),
  });

  const emitStatus = () => {
    const s = status();
    for (const h of listeners) h.onStatus(s);
    pushSse("status", JSON.stringify(s));
  };

  const emitOrder = (o: Order) => {
    for (const h of listeners) h.onOrder(o);
    pushSse("order", JSON.stringify(o));
  };

  const pushSse = (event: string, data: string) => {
    void event;
    void data;
  };

  const nextCode = () => {
    const c = codeSeq;
    codeSeq += 1;
    return `D${c}`;
  };

  const nextQueue = () => {
    const q = queueSeq;
    queueSeq += 1;
    return `A${String(q).padStart(3, "0")}`;
  };

  const randomPin = () =>
    String(Math.floor(100000 + Math.random() * 900000));

  const issueTicket = (o: Order, at: number): Order => {
    const issued = new Date(at).toISOString();
    const pinExp = new Date(at + PIN_TTL_MS).toISOString();
    return {
      ...o,
      ticket: {
        queueNumber: nextQueue(),
        pin: randomPin(),
        issuedAt: issued,
        expiresAt: pinExp,
      },
    };
  };

  const applyPay = (
    o: Order,
    kind: "ok" | "wrong" | "late-ticket" | "late-no-ticket",
  ) => {
    const at = nowFn();
    if (kind === "wrong") {
      const updated = { ...o, status: "wrong_amount" as OrderStatus, ticket: null };
      orders.set(updated.id, updated);
      emitOrder(updated);
      return;
    }
    if (kind === "late-no-ticket") {
      const updated = { ...o, status: "paid_late" as OrderStatus, ticket: null };
      orders.set(updated.id, updated);
      emitOrder(updated);
      return;
    }
    if (kind === "late-ticket") {
      const updated = issueTicket({ ...o, status: "paid_late" }, at);
      orders.set(updated.id, updated);
      emitOrder(updated);
      return;
    }
    const updated = issueTicket({ ...o, status: "paid" }, at);
    orders.set(updated.id, updated);
    emitOrder(updated);
    if (cfg.name === "duplicate") {
      schedule(5000, () => {
        const dup = orders.get(updated.id);
        if (!dup) return;
        const d = { ...dup, status: "duplicate" as OrderStatus };
        orders.set(d.id, d);
        emitOrder(d);
      });
    }
  };

  const onOrderCreated = (o: Order) => {
    orders.set(o.id, o);
    emitOrder(o);
    if (o.method === "bank" && cfg.payAfterMs != null) {
      schedule(cfg.payAfterMs, () => {
        const cur = orders.get(o.id);
        if (!cur || cur.status !== "awaiting_payment") return;
        applyPay(cur, cfg.payKind ?? "ok");
      });
    }
    if (cfg.bankDropAfterMs != null) {
      schedule(cfg.bankDropAfterMs, () => {
        bankOnline = false;
        emitStatus();
      });
    }
    if (cfg.staffCancelAfterMs != null) {
      schedule(cfg.staffCancelAfterMs, () => {
        const cur = orders.get(o.id);
        if (!cur) return;
        const c = { ...cur, status: "cancelled" as OrderStatus };
        orders.set(c.id, c);
        emitOrder(c);
      });
    }
  };

  const guard = () => {
    if (cfg.unauthorized) throw new ApiError("unauthorized");
    if (!isHubUp()) throw new ApiError("network");
  };

  const api: PosApi = {
    mock: true,
    async getCatalog() {
      guard();
      return catalog();
    },
    async getStatus() {
      guard();
      return status();
    },
    async createOrder(req: CreateOrderRequest) {
      guard();
      const pkg = catalog().packages.find((p) => p.id === req.packageId);
      if (!pkg) throw new ApiError("invalid");
      const at = nowFn();
      const id = `ord-${at}-${Math.random().toString(36).slice(2, 8)}`;
      let method = req.method;
      if (method === "bank" && !bankOnline) {
        throw new ApiError("paymentOffline");
      }
      const amountVnd = pkg.priceVnd;
      let order: Order = {
        id,
        code: nextCode(),
        status: method === "cash" ? "awaiting_cash" : "awaiting_payment",
        method,
        packageId: req.packageId,
        people: req.people,
        amountVnd,
        lang: req.lang,
        zaloPhone: req.zaloPhone,
        createdAt: new Date(at).toISOString(),
        expiresAt: new Date(at + ORDER_ORDER_TTL_MS).toISOString(),
        bank: null,
        ticket: null,
      };
      if (method === "bank") {
        order.bank = {
          qrPayload: MOCK_QR,
          transferNote: `${order.code} Cumulus`,
          expiresAt: new Date(at + cfg.qrLifeMs).toISOString(),
        };
      }
      onOrderCreated(order);
      if (method === "cash" && cfg.cashConfirmAfterMs != null) {
        schedule(cfg.cashConfirmAfterMs, () => {
          const cur = orders.get(id);
          if (!cur || cur.status !== "awaiting_cash") return;
          const paid = issueTicket({ ...cur, status: "paid" }, nowFn());
          orders.set(paid.id, paid);
          emitOrder(paid);
        });
      }
      return order;
    },
    async getOrder(id: string) {
      guard();
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      return o;
    },
    async payCash(id: string) {
      guard();
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      const u = { ...o, status: "awaiting_cash" as OrderStatus, method: "cash" as const };
      orders.set(id, u);
      emitOrder(u);
      return u;
    },
    async renew(id: string) {
      guard();
      const o = orders.get(id);
      if (!o) throw new ApiError("notFound");
      if (o.ticket) return o;
      const at = nowFn();
      const bank = bankOnline
        ? {
            qrPayload: MOCK_QR,
            transferNote: `${o.code} Cumulus`,
            expiresAt: new Date(at + cfg.qrLifeMs).toISOString(),
          }
        : null;
      const u: Order = {
        ...o,
        status: "awaiting_payment",
        method: "bank",
        bank,
      };
      orders.set(id, u);
      emitOrder(u);
      return u;
    },
    async leave(id: string) {
      guard();
      void id;
    },
    async heartbeat(hb: Heartbeat) {
      guard();
      heartbeats.push(hb);
    },
    subscribe(h: StreamHandlers) {
      listeners.add(h);
      const streamOk = streamForced && cfg.streamUp;
      h.onConnection(streamOk);
      if (!streamOk) return () => listeners.delete(h);

      let pingTimer: ReturnType<typeof setInterval> | undefined;
      const startPing = () => {
        pingTimer = setInterval(() => {
          pushSse("ping", "");
        }, 15_000);
      };
      startPing();

      if (cfg.staffResetAfterMs != null) {
        schedule(cfg.staffResetAfterMs, () => {
          pushSse("reset", JSON.stringify({ reason: "staff" }));
          for (const l of listeners) l.onReset();
        });
      }

      return () => {
        listeners.delete(h);
        if (pingTimer) clearInterval(pingTimer);
      };
    },
  };

  const controls = {
    pay(kind: "ok" | "wrong" | "late-ticket" | "late-no-ticket") {
      const last = [...orders.values()].find((o) => o.status === "awaiting_payment");
      if (last) applyPay(last, kind);
    },
    confirmCash() {
      const last = [...orders.values()].find((o) => o.status === "awaiting_cash");
      if (!last) return;
      const paid = issueTicket({ ...last, status: "paid" }, nowFn());
      orders.set(paid.id, paid);
      emitOrder(paid);
    },
    staffReset() {
      pushSse("reset", JSON.stringify({ reason: "staff" }));
      for (const l of listeners) l.onReset();
    },
    staffCancel() {
      const last = [...orders.values()].reverse().find((o) => !o.ticket);
      if (!last) return;
      const c = { ...last, status: "cancelled" as OrderStatus };
      orders.set(c.id, c);
      emitOrder(c);
    },
    bank(online: boolean) {
      bankOnline = online;
      emitStatus();
    },
    hub(up: boolean) {
      hubForced = up;
    },
    stream(up: boolean) {
      streamForced = up;
      for (const l of listeners) l.onConnection(up && cfg.streamUp);
    },
    queue(delta: number) {
      if (!queue) queue = { groupsWaiting: 0, estimatedMinutes: 0 };
      queue = {
        groupsWaiting: Math.max(0, queue.groupsWaiting + delta),
        estimatedMinutes: queue.estimatedMinutes,
      };
      emitStatus();
    },
    heartbeats: () => [...heartbeats],
  };

  if (options.attachWindowMock !== false && typeof window !== "undefined") {
    window.__posMock = controls;
  }

  return api;
}