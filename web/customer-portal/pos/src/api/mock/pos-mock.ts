import type {
  Catalog,
  CreateOrderRequest,
  Heartbeat,
  Order,
  OrderStatus,
  PosApi,
  PosStatus,
  RepeatOffer,
  StreamHandlers,
} from "../types.ts";
import { ApiError } from "../errors.ts";
import { loadMockPersisted, saveMockPersisted } from "./persist.ts";
import { MOCK_USED_CODE, readDemoFromLocation, resolveScenario } from "./scenarios.ts";

import catalogJson from "../../../../../../shared-contracts/data/packages.json";

const MOCK_QR = "MAU THU - KHONG CHUYEN TIEN";
const ORDER_ORDER_TTL_MS = 30 * 60 * 1000;
const PIN_TTL_MS = 45 * 60 * 1000;
const REPEAT_WRONG_LIMIT = 5;
const REPEAT_LOCK_MS = 5 * 60 * 1000;

export interface MockOptions {
  scenario?: string;
  now?: () => number;
  attachWindowMock?: boolean;
}

export function createMockPosApi(options: MockOptions = {}): PosApi {
  const rawNow = options.now ?? (() => Date.now());
  const scenarioName = options.scenario ?? readDemoFromLocation();
  const cfg = resolveScenario(scenarioName);
  const startedAt = rawNow();

  const persisted = loadMockPersisted(scenarioName);
  const orders = new Map<string, Order>();
  const recoverOrderId =
    typeof localStorage !== "undefined"
      ? localStorage.getItem("pos.currentOrderId")
      : null;
  if (persisted) {
    for (const [id, o] of Object.entries(persisted.orders)) {
      const terminal =
        o.ticket != null ||
        o.status === "paid" ||
        o.status === "paid_late" ||
        o.status === "duplicate";
      if (terminal && recoverOrderId !== id) continue;
      orders.set(id, o);
    }
  }
  const listeners = new Set<StreamHandlers>();
  const heartbeats: Heartbeat[] = [];
  let codeSeq = persisted?.codeSeq ?? 417;
  let queueSeq = persisted?.queueSeq ?? 21;
  let hubForced = persisted?.hubForced ?? true;
  let hubDownSince: number | null = null;
  const payDueAt = new Map<string, number>();
  const resumePayWhenHubUp: Array<() => void> = [];
  let streamForced = cfg.streamUp;
  let bankOnline = persisted?.bankOnline ?? cfg.paymentOnline;
  let queue = cfg.queue;
  let repeatOrderId: string | null = null;
  let repeatWrong = 0;
  let repeatLockedUntil = 0;

  const persist = () => {
    saveMockPersisted({
      scenario: scenarioName,
      orders: Object.fromEntries(orders),
      codeSeq,
      queueSeq,
      bankOnline,
      hubForced,
    });
  };

  const putOrder = (o: Order) => {
    orders.set(o.id, o);
    persist();
  };

  type TimedJob = { at: number; fn: () => void };
  const timedJobs: TimedJob[] = [];
  let lastPumpedAt = -Infinity;
  let pumping = false;
  let pumpAgain = false;

  const pump = () => {
    if (pumping) {
      pumpAgain = true;
      return;
    }
    pumping = true;
    try {
      do {
        pumpAgain = false;
        const now = rawNow();
        lastPumpedAt = now;
        timedJobs.sort((a, b) => a.at - b.at);
        while (timedJobs.length > 0 && timedJobs[0].at <= now) {
          const job = timedJobs.shift()!;
          job.fn();
        }
      } while (pumpAgain);
    } finally {
      pumping = false;
    }
  };

  /** Scenario clock — each time advance (Playwright clock.runFor / bump) runs due work immediately. */
  const nowFn = () => {
    const now = rawNow();
    if (now > lastPumpedAt) pump();
    return now;
  };

  /** Schedule at absolute rawNow; wake with virtual timer (no wait for next API call). */
  const schedule = (ms: number, fn: () => void) => {
    const at = rawNow() + ms;
    timedJobs.push({ at, fn });
    const delay = Math.max(0, at - rawNow());
    if (delay === 0) {
      queueMicrotask(() => pump());
    } else if (typeof setTimeout !== "undefined") {
      setTimeout(() => pump(), delay);
    }
  };

  const nextHubUpAt = (): number | null => {
    if (!hubForced) return null;
    const now = rawNow();
    if (cfg.hubDownUntilMs != null && now - startedAt < cfg.hubDownUntilMs) {
      return startedAt + cfg.hubDownUntilMs;
    }
    if (cfg.hubDropAfterMs != null && cfg.hubRestoreAfterMs != null) {
      const t = now - startedAt;
      if (t >= cfg.hubDropAfterMs && t < cfg.hubRestoreAfterMs) {
        return startedAt + cfg.hubRestoreAfterMs;
      }
    }
    return null;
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
      putOrder(updated);
      emitOrder(updated);
      return;
    }
    if (kind === "late-no-ticket") {
      const updated = { ...o, status: "paid_late" as OrderStatus, ticket: null };
      putOrder(updated);
      emitOrder(updated);
      return;
    }
    if (kind === "late-ticket") {
      const updated = issueTicket({ ...o, status: "paid_late" }, at);
      putOrder(updated);
      emitOrder(updated);
      return;
    }
    const updated = issueTicket({ ...o, status: "paid" }, at);
    putOrder(updated);
    emitOrder(updated);
    if (cfg.name === "duplicate") {
      schedule(5000, () => {
        const dup = orders.get(updated.id);
        if (!dup) return;
        const d = { ...dup, status: "duplicate" as OrderStatus };
        putOrder(d);
        emitOrder(d);
      });
    }
  };

  const scheduleAutoPay = (orderId: string) => {
    if (cfg.payAfterMs == null) return;
    payDueAt.set(orderId, rawNow() + cfg.payAfterMs);
    const attempt = () => {
      const cur = orders.get(orderId);
      if (!cur || cur.status !== "awaiting_payment") return;
      const due = payDueAt.get(orderId) ?? rawNow();
      const now = rawNow();
      if (!isHubUp()) {
        const hubAt = nextHubUpAt();
        if (hubAt == null) {
          if (!resumePayWhenHubUp.includes(attempt)) resumePayWhenHubUp.push(attempt);
          return;
        }
        const when = Math.max(due, hubAt);
        if (now < when) schedule(when - now, attempt);
        return;
      }
      if (now < due) {
        schedule(due - now, attempt);
        return;
      }
      applyPay(cur, cfg.payKind ?? "ok");
    };
    schedule(cfg.payAfterMs, attempt);
  };

  const onOrderCreated = (o: Order) => {
    putOrder(o);
    emitOrder(o);
    if (o.method === "bank") {
      scheduleAutoPay(o.id);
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
        putOrder(c);
        emitOrder(c);
      });
    }
  };

  const repeatPrice = (price: number) =>
    Math.floor((price * (100 - catalog().repeatPercentOff)) / 100 / 1000) * 1000;

  const checkRepeatCode = (code: string) => {
    const now = nowFn();
    if (now < repeatLockedUntil) throw new ApiError("tooManyAttempts");
    const holder = repeatOrderId ? orders.get(repeatOrderId) : undefined;
    const spent =
      holder != null &&
      !["awaiting_payment", "awaiting_cash", "expired", "cancelled"].includes(holder.status);
    if (code === MOCK_USED_CODE && !spent) {
      repeatWrong = 0;
      return;
    }
    repeatWrong += 1;
    if (repeatWrong < REPEAT_WRONG_LIMIT) throw new ApiError("repeatCodeNotUsable");
    repeatWrong = 0;
    repeatLockedUntil = now + REPEAT_LOCK_MS;
    throw new ApiError("tooManyAttempts");
  };

  /** The discount moves to the new order, so an earlier unpaid one is cancelled. */
  const holdRepeatDiscount = (orderId: string) => {
    const earlier = repeatOrderId ? orders.get(repeatOrderId) : undefined;
    repeatOrderId = orderId;
    if (!earlier || earlier.status === "cancelled") return;
    const cancelled = { ...earlier, status: "cancelled" as OrderStatus };
    putOrder(cancelled);
    emitOrder(cancelled);
  };

  const guard = () => {
    pump();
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
    async repeatOffer(code: string): Promise<RepeatOffer> {
      guard();
      checkRepeatCode(code);
      const { packages, repeatPercentOff } = catalog();
      return {
        percentOff: repeatPercentOff,
        prices: Object.fromEntries(packages.map((p) => [p.id, repeatPrice(p.priceVnd)])),
      };
    },
    async createOrder(req: CreateOrderRequest) {
      guard();
      const pkg = catalog().packages.find((p) => p.id === req.packageId);
      if (!pkg) throw new ApiError("invalid");
      const at = nowFn();
      const id = `ord-${at}-${Math.random().toString(36).slice(2, 8)}`;
      const method = req.method;
      if (method === "bank" && !bankOnline) {
        throw new ApiError("paymentOffline");
      }
      let amountVnd = pkg.priceVnd;
      if (req.repeatCode) {
        checkRepeatCode(req.repeatCode);
        amountVnd = repeatPrice(pkg.priceVnd);
        holdRepeatDiscount(id);
      }
      const order: Order = {
        id,
        code: nextCode(),
        status: method === "cash" ? "awaiting_cash" : "awaiting_payment",
        method,
        packageId: req.packageId,
        people: req.people,
        amountVnd,
        discountVnd: pkg.priceVnd - amountVnd,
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
          putOrder(paid);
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
      putOrder(u);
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
      putOrder(u);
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

  const resetRuntime = () => {
    orders.clear();
    timedJobs.length = 0;
    payDueAt.clear();
    resumePayWhenHubUp.length = 0;
    lastPumpedAt = -Infinity;
    pumpAgain = false;
    codeSeq = 417;
    queueSeq = 21;
    hubForced = true;
    hubDownSince = null;
    bankOnline = cfg.paymentOnline;
    queue = cfg.queue;
    repeatOrderId = null;
    repeatWrong = 0;
    repeatLockedUntil = 0;
  };

  const controls = {
    resetRuntime,
    pay(kind: "ok" | "wrong" | "late-ticket" | "late-no-ticket") {
      const last = [...orders.values()].find((o) => o.status === "awaiting_payment");
      if (last) applyPay(last, kind);
    },
    confirmCash() {
      const last = [...orders.values()].find((o) => o.status === "awaiting_cash");
      if (!last) return;
      const paid = issueTicket({ ...last, status: "paid" }, nowFn());
      putOrder(paid);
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
      putOrder(c);
      emitOrder(c);
    },
    bank(online: boolean) {
      bankOnline = online;
      persist();
      emitStatus();
    },
    hub(up: boolean) {
      const now = nowFn();
      if (hubForced && !up) {
        hubDownSince = now;
      } else if (!hubForced && up && hubDownSince != null) {
        const delta = now - hubDownSince;
        for (const [id, due] of payDueAt) {
          payDueAt.set(id, due + delta);
        }
        hubDownSince = null;
      }
      hubForced = up;
      persist();
      if (up && resumePayWhenHubUp.length) {
        const jobs = resumePayWhenHubUp.splice(0);
        for (const job of jobs) job();
      }
      pump();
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
    /** Test/debug: call renew on mock server (same path as real API). */
    renewOrder: (id: string) => api.renew(id),
    getOrder: (id: string) => api.getOrder(id),
    /** Run due work at current clock (after clock.runFor or time bump). */
    flushTimers: () => pump(),
  };

  if (options.attachWindowMock !== false && typeof window !== "undefined") {
    window.__posMock = controls;
  }

  return api;
}