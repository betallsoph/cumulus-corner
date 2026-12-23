import { describe, expect, it } from "vitest";
import {
  buildCreateOrderRequest,
  initialFlowState,
  step,
  type FlowState,
} from "../../src/flow/flow.ts";
import type { Catalog, Order } from "../../src/api/types.ts";
import {
  cashReturnSec,
  doneReturnSec,
  hubLostAfterFails,
  hubLostOnPaymentGraceSec,
  idleTimeoutSec,
  pausedRetrySec,
  qrExpiredReturnSec,
} from "../../src/config.ts";

const catalog: Catalog = {
  packages: [
    {
      id: "hoc-sinh",
      tier: 1,
      name: { vi: "HS", en: "HS" },
      priceVnd: 39000,
      minutes: { total: 12, shoot: 5, select: 7 },
      poses: 6,
      outputs: { vi: "x", en: "x" },
      digital: false,
      highlight: false,
      maxPeople: null,
      prints: { sheet: "strip-2x6", count: 1 },
      reshootPriceVnd: 20000,
    },
    {
      id: "cap-doi",
      tier: 2,
      name: { vi: "CD", en: "CD" },
      priceVnd: 79000,
      minutes: { total: 12, shoot: 5, select: 7 },
      poses: 8,
      outputs: { vi: "x", en: "x" },
      digital: true,
      highlight: false,
      maxPeople: 2,
      prints: { sheet: "strip-2x6", count: 1 },
      reshootPriceVnd: 40000,
    },
    {
      id: "nhom-ban",
      tier: 3,
      name: { vi: "NB", en: "NB" },
      priceVnd: 99000,
      minutes: { total: 15, shoot: 6, select: 9 },
      poses: 10,
      outputs: { vi: "x", en: "x" },
      digital: true,
      highlight: false,
      maxPeople: 8,
      prints: { sheet: "large-4x6", count: 2 },
      reshootPriceVnd: 50000,
    },
  ],
};

const base = (now: number): FlowState => ({
  ...initialFlowState(now),
  catalog,
  status: {
    queue: null,
    paymentOnline: true,
    serverTime: new Date(now).toISOString(),
  },
});

const order = (partial: Partial<Order> & Pick<Order, "id" | "status">): Order => ({
  id: partial.id,
  code: partial.code ?? "D001",
  status: partial.status,
  method: partial.method ?? "bank",
  packageId: partial.packageId ?? "nhom-ban",
  people: partial.people ?? 2,
  amountVnd: partial.amountVnd ?? 99000,
  lang: partial.lang ?? "vi",
  zaloPhone: partial.zaloPhone ?? null,
  createdAt: partial.createdAt ?? new Date(0).toISOString(),
  expiresAt: partial.expiresAt ?? new Date(3_600_000).toISOString(),
  bank: partial.bank ?? {
    qrPayload: "MAU THU - KHONG CHUYEN TIEN",
    transferNote: "D001",
    expiresAt: new Date(300_000).toISOString(),
  },
  ticket: partial.ticket ?? null,
});

describe("flow.step", () => {
  it("1. Idle language buttons open screen 2 in that language", () => {
    const t0 = 1000;
    let s = base(t0);
    s = step(s, { type: "start", lang: "en" }, t0).state;
    expect(s.screen).toBe("package");
    expect(s.lang).toBe("en");
    s = step(initialFlowState(t0), { type: "start", lang: "vi" }, t0).state;
    expect(s.lang).toBe("vi");
  });

  it("2. Continue disabled until package and people chosen", () => {
    const t0 = 0;
    let s = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    s = step(s, { type: "continue" }, t0).state;
    expect(s.screen).toBe("package");
  });

  it("3. Switching to smaller max people clears people selection", () => {
    const t0 = 0;
    let s = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    s = step(s, { type: "selectPackage", packageId: "nhom-ban" }, t0).state;
    s = step(s, { type: "selectPeople", n: 5 }, t0).state;
    s = step(s, { type: "selectPackage", packageId: "cap-doi" }, t0).state;
    expect(s.people).toBeNull();
  });

  it("4. Non-digital package skips to screen 4; digital goes via screen 3", () => {
    const t0 = 0;
    let s = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    s = step(s, { type: "selectPackage", packageId: "hoc-sinh" }, t0).state;
    s = step(s, { type: "selectPeople", n: 2 }, t0).state;
    const r1 = step(s, { type: "continue" }, t0);
    expect(r1.state.screen).toBe("payment");
    expect(r1.effects.some((e) => e.type === "createOrder")).toBe(true);

    let s2 = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    s2 = step(s2, { type: "selectPackage", packageId: "nhom-ban" }, t0).state;
    s2 = step(s2, { type: "selectPeople", n: 2 }, t0).state;
    s2 = step(s2, { type: "continue" }, t0).state;
    expect(s2.screen).toBe("info");
  });

  it("5. Screen 3: bad phone / no consent / valid; skip Zalo", () => {
    const t0 = 0;
    let s = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    s = step(s, { type: "selectPackage", packageId: "nhom-ban" }, t0).state;
    s = step(s, { type: "selectPeople", n: 2 }, t0).state;
    s = step(s, { type: "continue" }, t0).state;
    s = step(s, { type: "phoneDigit", d: "0" }, t0).state;
    s = step(s, { type: "phoneDigit", d: "2" }, t0).state;
    s = step(s, { type: "continue" }, t0).state;
    expect(s.screen).toBe("info");
    s = step(s, { type: "phoneClear" }, t0).state;
    for (const d of "0912345678") {
      s = step(s, { type: "phoneDigit", d }, t0).state;
    }
    s = step(s, { type: "continue" }, t0).state;
    expect(s.screen).toBe("info");
    s = step(s, { type: "toggleConsent" }, t0).state;
    const ok = step(s, { type: "continue" }, t0);
    expect(ok.state.screen).toBe("payment");
    const req = buildCreateOrderRequest(ok.state, "bank");
    expect(req?.zaloPhone).toMatch(/^84/);
    expect(req?.zaloConsent).toBe(true);

    let skip = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    skip = step(skip, { type: "selectPackage", packageId: "nhom-ban" }, t0).state;
    skip = step(skip, { type: "selectPeople", n: 1 }, t0).state;
    skip = step(skip, { type: "continue" }, t0).state;
    skip = step(skip, { type: "skipZalo" }, t0).state;
    const skipReq = buildCreateOrderRequest(skip, "bank");
    expect(skipReq?.zaloPhone).toBeNull();
    expect(skipReq?.zaloConsent).toBe(false);
  });

  it("6. Bank online creates bank order; offline blocks 4c create", () => {
    const t0 = 0;
    let s = base(t0);
    s.status = { ...s.status!, paymentOnline: true };
    s = step(s, { type: "start", lang: "vi" }, t0).state;
    s = step(s, { type: "selectPackage", packageId: "hoc-sinh" }, t0).state;
    s = step(s, { type: "selectPeople", n: 1 }, t0).state;
    const on = step(s, { type: "continue" }, t0);
    expect(on.effects.some((e) => e.type === "createOrder")).toBe(true);

    let off = base(t0);
    off.status = { ...off.status!, paymentOnline: false };
    off = step(off, { type: "start", lang: "vi" }, t0).state;
    off = step(off, { type: "selectPackage", packageId: "hoc-sinh" }, t0).state;
    off = step(off, { type: "selectPeople", n: 1 }, t0).state;
    const offR = step(off, { type: "continue" }, t0);
    expect(offR.state.paymentPhase).toBe("4c");
    expect(offR.effects.some((e) => e.type === "createOrder")).toBe(false);
  });

  it("7. paymentOffline order enters 4c", () => {
    const t0 = 0;
    let s = base(t0);
    s = step(s, { type: "start", lang: "vi" }, t0).state;
    s = step(s, { type: "selectPackage", packageId: "hoc-sinh" }, t0).state;
    s = step(s, { type: "selectPeople", n: 1 }, t0).state;
    s = step(s, { type: "continue" }, t0).state;
    s = step(s, { type: "orderCreateFailed", kind: "paymentOffline" }, t0).state;
    expect(s.paymentPhase).toBe("4c");
  });

  it("8. Order with ticket reaches screen 5 from any state", () => {
    const t0 = 0;
    let s = base(t0);
    s = step(s, { type: "start", lang: "vi" }, t0).state;
    const o = order({
      id: "o1",
      status: "paid_late",
      ticket: {
        queueNumber: "A021",
        pin: "123456",
        issuedAt: new Date(t0).toISOString(),
        expiresAt: new Date(t0 + 9999).toISOString(),
      },
    });
    s = step(s, { type: "orderUpdated", order: o }, t0).state;
    expect(s.screen).toBe("done");
  });

  it("9. order.status maps to correct screen", () => {
    const t0 = 100_000;
    const cases: Array<{ status: Order["status"]; screen: string }> = [
      { status: "awaiting_payment", screen: "payment" },
      { status: "awaiting_cash", screen: "cash" },
      { status: "paid", screen: "done" },
      { status: "wrong_amount", screen: "counter" },
      { status: "cancelled", screen: "counter" },
    ];
    for (const c of cases) {
      let s = base(t0);
      s = step(s, { type: "start", lang: "vi" }, t0).state;
      const o = order({ id: `o-${c.status}`, status: c.status });
      s = step(s, { type: "orderUpdated", order: o }, t0).state;
      expect(s.screen).toBe(c.screen);
    }
  });

  it("10. Expired QR goes 4b; 4b without touch returns idle and leaves", () => {
    const t0 = 0;
    const exp = t0 + 1000;
    let s = base(t0);
    s.screen = "payment";
    s.paymentPhase = "4a";
    s.order = order({
      id: "o",
      status: "awaiting_payment",
      bank: {
        qrPayload: "x",
        transferNote: "n",
        expiresAt: new Date(exp).toISOString(),
      },
    });
    s = step(s, { type: "tick" }, exp + 1).state;
    expect(s.paymentPhase).toBe("4b");
    expect(s.qrExpiredIdleAt).not.toBeNull();
    const end = step(
      s,
      { type: "tick" },
      (s.qrExpiredIdleAt ?? 0) + qrExpiredReturnSec * 1000 + 1,
    );
    expect(end.state.screen).toBe("idle");
    expect(end.effects.some((e) => e.type === "leaveOrder")).toBe(true);
  });

  it("11. Screens 2–3: warn at 60s, idle at 75s; touch resets", () => {
    const t0 = 0;
    let s = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    const warnMs = (idleTimeoutSec - 15) * 1000;
    s = step(s, { type: "tick" }, t0 + warnMs).state;
    expect(s.idleWarning).toBe(true);
    s = step(s, { type: "touch" }, t0 + warnMs + 1).state;
    expect(s.idleWarning).toBe(false);
    const back = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    const idle = step(back, { type: "tick" }, t0 + idleTimeoutSec * 1000 + 1);
    expect(idle.state.screen).toBe("idle");
  });

  it("12. Screen 4 no idle warning layer without 5 min touch", () => {
    const t0 = 0;
    let s = base(t0);
    s.screen = "payment";
    s.paymentPhase = "4a";
    s = step(s, { type: "tick" }, t0 + 300_000).state;
    expect(s.idleWarning).toBe(false);
  });

  it("13. Screen 5 auto-return after doneReturnSec; Done goes immediately", () => {
    const t0 = 0;
    const s = base(t0);
    s.screen = "done";
    s.doneReturnAt = t0 + doneReturnSec * 1000;
    const auto = step(s, { type: "tick" }, t0 + doneReturnSec * 1000 + 1);
    expect(auto.state.screen).toBe("idle");
    const s2 = base(t0);
    s2.screen = "done";
    const btn = step(s2, { type: "done" }, t0 + 100);
    expect(btn.state.screen).toBe("idle");
  });

  it("14. Screen A: auto-return cashReturnSec; prior ticket still Done", () => {
    const t0 = 0;
    const s = base(t0);
    s.screen = "cash";
    s.cashReturnAt = t0 + cashReturnSec * 1000;
    const toIdle = step(s, { type: "tick" }, t0 + cashReturnSec * 1000 + 1);
    expect(toIdle.state.screen).toBe("idle");

    const s2 = base(t0);
    s2.screen = "cash";
    s2.cashReturnAt = t0 + cashReturnSec * 1000;
    s2.order = order({
      id: "c",
      status: "awaiting_cash",
      ticket: {
        queueNumber: "A030",
        pin: "111111",
        issuedAt: new Date(t0).toISOString(),
        expiresAt: new Date(t0 + 999).toISOString(),
      },
    });
    const toDone = step(s2, { type: "tick" }, t0 + cashReturnSec * 1000 + 1);
    expect(toDone.state.screen).toBe("done");
  });

  it("15. Staff reset to idle", () => {
    const t0 = 0;
    const s = base(t0);
    s.screen = "payment";
    s.order = order({ id: "w", status: "awaiting_payment" });
    const r = step(s, { type: "staffReset" }, t0);
    expect(r.state.screen).toBe("idle");
    expect(r.effects.some((e) => e.type === "leaveOrder")).toBe(true);
    expect(r.effects.some((e) => e.type === "clearOrderId")).toBe(true);
  });

  it("16. Bank drop during 4a goes 4c-drop", () => {
    const t0 = 0;
    let s = base(t0);
    s.screen = "payment";
    s.paymentPhase = "4a";
    s.order = order({ id: "b", status: "awaiting_payment" });
    s = step(s, {
      type: "statusUpdated",
      status: { queue: null, paymentOnline: false, serverTime: new Date(t0).toISOString() },
    }, t0).state;
    expect(s.paymentPhase).toBe("4c-drop");
  });

  it("17. Network errors on 4a: reconnect banner then paused with order", () => {
    const t0 = 0;
    let s = base(t0);
    s.screen = "payment";
    s.paymentPhase = "4a";
    s.order = order({ id: "h", status: "awaiting_payment" });
    for (let i = 0; i < hubLostAfterFails; i += 1) {
      s = step(s, { type: "apiNetworkError" }, t0 + i).state;
    }
    expect(s.paymentPhase).toBe("4d");
    const late = step(s, { type: "tick" }, t0 + hubLostOnPaymentGraceSec * 1000 + 1);
    expect(late.state.screen).toBe("paused");
    expect(late.state.order?.id).toBe("h");
  });

  it("18. Hub loss on other screens → paused; recover on retry", () => {
    const t0 = 0;
    let s = step(base(t0), { type: "start", lang: "vi" }, t0).state;
    for (let i = 0; i < hubLostAfterFails; i += 1) {
      s = step(s, { type: "apiNetworkError" }, t0 + i).state;
    }
    expect(s.screen).toBe("paused");
    s = step(s, { type: "apiSuccess" }, t0 + 100).state;
    expect(s.consecutiveNetworkFails).toBe(0);
    const rec = step(s, { type: "recoverBegin" }, t0 + 101);
    expect(rec.effects.some((e) => e.type === "runRecovery")).toBe(true);
  });

  it("19. 401 → unauthorized paused", () => {
    const t0 = 0;
    let s = base(t0);
    s = step(s, { type: "apiUnauthorized" }, t0).state;
    expect(s.screen).toBe("paused");
    expect(s.pausedReason).toBe("unauthorized");
  });

  it("20. Return idle: Vietnamese, clear choices, reload catalog", () => {
    const t0 = 0;
    const s = base(t0);
    s.lang = "en";
    s.selectedPackageId = "nhom-ban";
    s.phoneDigits = "0912345678";
    const r = step(s, { type: "toIdle" }, t0);
    expect(r.state.lang).toBe("vi");
    expect(r.state.selectedPackageId).toBeNull();
    expect(r.state.phoneDigits).toBe("");
    expect(r.effects.some((e) => e.type === "loadCatalog")).toBe(true);
  });

  it("21. Restore: catalog/status error → screen C", () => {
    const t0 = 0;
    const r = step(base(t0), { type: "recoverFailed" }, t0);
    expect(r.state.screen).toBe("paused");
    expect(r.state.pausedReason).toBe("hub");
    expect(r.state.nextPausedRetryAt).toBe(t0 + pausedRetrySec * 1000);
  });

  it("22. Restore: no saved order id → idle", () => {
    const t0 = 1_000_000;
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: null,
      storedOrderId: null,
    }, t0);
    expect(r.state.screen).toBe("idle");
  });

  it("23. Restore: awaiting payment, valid QR → screen 4 (4a)", () => {
    const t0 = 1_000_000;
    const payOrder = order({
      id: "p1",
      status: "awaiting_payment",
      bank: {
        qrPayload: "x",
        transferNote: "n",
        expiresAt: new Date(t0 + 60_000).toISOString(),
      },
    });
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: payOrder,
      storedOrderId: "p1",
    }, t0);
    expect(r.state.screen).toBe("payment");
    expect(r.state.paymentPhase).toBe("4a");
  });

  it("24. Restore: ticket issued within 30s → screen 5", () => {
    const t0 = 1_000_000;
    const ticketOrder = order({
      id: "t1",
      status: "paid",
      ticket: {
        queueNumber: "A099",
        pin: "999999",
        issuedAt: new Date(t0 - 5000).toISOString(),
        expiresAt: new Date(t0 + 99_000).toISOString(),
      },
    });
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: ticketOrder,
      storedOrderId: "t1",
    }, t0);
    expect(r.state.screen).toBe("done");
    expect(r.state.doneReturnRemainingSec).toBeGreaterThan(0);
  });

  it("25. Restore: ticket older than 30s clears order, idle", () => {
    const t0 = 1_000_000;
    const oldTicket = order({
      id: "t-old",
      status: "paid",
      ticket: {
        queueNumber: "A088",
        pin: "888888",
        issuedAt: new Date(t0 - 31_000).toISOString(),
        expiresAt: new Date(t0 + 99_000).toISOString(),
      },
    });
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: oldTicket,
      storedOrderId: "t-old",
    }, t0);
    expect(r.state.screen).toBe("idle");
    expect(r.effects.some((e) => e.type === "clearOrderId")).toBe(true);
  });

  it("26. Restore: cash within 30s → screen A", () => {
    const t0 = 1_000_000;
    const cashOrder = order({
      id: "c1",
      status: "awaiting_cash",
      method: "cash",
      bank: null,
      createdAt: new Date(t0 - 10_000).toISOString(),
    });
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: cashOrder,
      storedOrderId: "c1",
    }, t0);
    expect(r.state.screen).toBe("cash");
  });

  it("27. Restore: cash older than 30s → idle", () => {
    const t0 = 1_000_000;
    const staleCash = order({
      id: "c-old",
      status: "awaiting_cash",
      method: "cash",
      bank: null,
      createdAt: new Date(t0 - 31_000).toISOString(),
    });
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: staleCash,
      storedOrderId: "c-old",
    }, t0);
    expect(r.state.screen).toBe("idle");
    expect(r.effects.some((e) => e.type === "clearOrderId")).toBe(true);
  });

  it("28. Restore: saved order id missing on server → idle", () => {
    const t0 = 1_000_000;
    const r = step(base(t0), {
      type: "recoverResult",
      catalog,
      status: base(t0).status!,
      order: null,
      storedOrderId: "missing",
    }, t0);
    expect(r.state.screen).toBe("idle");
  });

  it("29. Screen C retries restore every pausedRetrySec seconds", () => {
    const t0 = 0;
    const s = step(base(t0), { type: "recoverFailed" }, t0).state;
    const tick = step(s, { type: "tick" }, t0 + pausedRetrySec * 1000);
    expect(tick.effects.some((e) => e.type === "runRecovery")).toBe(true);
  });
});