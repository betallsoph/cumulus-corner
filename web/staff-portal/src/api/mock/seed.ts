import type { Catalog, HistoryEntry, StaffOrder } from "../types.ts";
import type { ScenarioConfig } from "./scenarios.ts";

const SHOP_CODE = "DL01";
const PIN_TTL_MS = 45 * 60 * 1000;
const ORDER_TTL_MS = 30 * 60 * 1000;

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function hist(at: string, action: HistoryEntry["action"], note: string | null = null): HistoryEntry {
  return { at, action, note, by: "staff-mock" };
}

function applyNeeds(order: StaffOrder): StaffOrder {
  let needsAction = false;
  let needsActionReason: StaffOrder["needsActionReason"] = null;
  if (order.status === "awaiting_cash") {
    needsAction = true;
    needsActionReason = "awaiting_cash";
  } else if (order.status === "paid_late" && !order.ticket) {
    needsAction = true;
    needsActionReason = "late_no_ticket";
  } else if (order.status === "wrong_amount") {
    needsAction = !order.ticket || order.needsAction;
    needsActionReason = "wrong_amount";
  } else if (order.status === "duplicate" && order.needsAction) {
    needsAction = true;
    needsActionReason = "duplicate";
  }
  return { ...order, needsAction, needsActionReason };
}

function baseOrder(
  id: string,
  code: string,
  pkgId: string,
  amount: number,
  createdMs: number,
  partial: Partial<StaffOrder> = {},
): StaffOrder {
  const createdAt = iso(createdMs);
  const o: StaffOrder = {
    id,
    code,
    shopCode: SHOP_CODE,
    source: "ipad",
    deviceId: "door-1",
    status: "awaiting_payment",
    method: "bank",
    packageId: pkgId,
    people: 2,
    amountVnd: amount,
    lang: "vi",
    zaloPhone: Math.random() > 0.33 ? "0912 *** 678" : null,
    zalo: "none",
    createdAt,
    expiresAt: iso(createdMs + ORDER_TTL_MS),
    payments: [],
    ticket: null,
    needsAction: false,
    needsActionReason: null,
    history: [hist(createdAt, "created")],
    ...partial,
  };
  return applyNeeds(o);
}

export interface SeedResult {
  orders: StaffOrder[];
  pins: Record<string, string>;
  nextCode: number;
  nextQueue: number;
}

export function buildScenarioSeed(
  cfg: ScenarioConfig,
  catalog: Catalog,
  nowMs: number,
): SeedResult {
  const pins: Record<string, string> = {};
  const pkgs = catalog.packages;
  const price = (id: string) => pkgs.find((p) => p.id === id)?.priceVnd ?? 99_000;

  let code = 400;
  const queue = 1;
  const orders: StaffOrder[] = [];

  const push = (o: StaffOrder, pin?: string) => {
    orders.push(applyNeeds(o));
    if (pin) pins[o.id] = pin;
  };

  if (cfg.name === "quiet") {
    return { orders, pins, nextCode: code, nextQueue: queue };
  }

  if (cfg.name === "rush") {
    for (let i = 0; i < 6; i++) {
      push(
        baseOrder(`cash-${i}`, `D${code++}`, "cap-doi", price("cap-doi"), nowMs - (i + 1) * 60_000, {
          status: "awaiting_cash",
          method: "cash",
        }),
      );
    }
    for (let i = 0; i < 2; i++) {
      push(
        baseOrder(`late-${i}`, `D${code++}`, "nhom-ban", price("nhom-ban"), nowMs - (i + 2) * 120_000, {
          status: "paid_late",
          payments: [{ amountVnd: price("nhom-ban"), at: iso(nowMs - 90_000), ref: `TXL${i}` }],
        }),
      );
    }
    push(
      baseOrder("wrong-1", `D${code++}`, "vip-dem", price("vip-dem"), nowMs - 180_000, {
        status: "wrong_amount",
        payments: [{ amountVnd: price("vip-dem") - 10_000, at: iso(nowMs - 150_000), ref: "TXW1" }],
      }),
    );
    push(
      baseOrder("dup-1", `D${code++}`, "thuong-luu", price("thuong-luu"), nowMs - 200_000, {
        status: "duplicate",
        needsAction: true,
        payments: [
          { amountVnd: price("thuong-luu"), at: iso(nowMs - 190_000), ref: "TXD1" },
          { amountVnd: price("thuong-luu"), at: iso(nowMs - 185_000), ref: "TXD2" },
        ],
        ticket: {
          queueNumber: "A001",
          issuedAt: iso(nowMs - 180_000),
          expiresAt: iso(nowMs - 180_000 + PIN_TTL_MS),
        },
      }),
      "482913",
    );
    return { orders, pins, nextCode: code, nextQueue: queue + 1 };
  }

  if (cfg.name === "zalo-fail") {
    push(
      baseOrder("zf-1", "D417", "cap-doi", price("cap-doi"), nowMs - 300_000, {
        status: "paid",
        zalo: "failed",
        payments: [{ amountVnd: price("cap-doi"), at: iso(nowMs - 280_000), ref: "TXZ1" }],
        ticket: {
          queueNumber: "A023",
          issuedAt: iso(nowMs - 270_000),
          expiresAt: iso(nowMs - 270_000 + PIN_TTL_MS),
        },
      }),
      "417913",
    );
  }

  if (cfg.name === "conflict") {
    push(
      baseOrder("conflict-cash", "D900", "hoc-sinh", price("hoc-sinh"), nowMs - 60_000, {
        status: "awaiting_cash",
        method: "cash",
        expiresAt: iso(nowMs + 2_000),
      }),
    );
  }

  const statuses: Array<Partial<StaffOrder> & { status: StaffOrder["status"] }> = [
    { status: "awaiting_payment" },
    { status: "awaiting_cash", method: "cash" },
    { status: "paid", ticket: { queueNumber: "A001", issuedAt: iso(nowMs), expiresAt: iso(nowMs + PIN_TTL_MS) } },
    { status: "paid_late", payments: [{ amountVnd: 79_000, at: iso(nowMs - 1000), ref: "T1" }] },
    { status: "duplicate", needsAction: true, payments: [
        { amountVnd: 99_000, at: iso(nowMs - 2000), ref: "T2" },
        { amountVnd: 99_000, at: iso(nowMs - 1500), ref: "T3" },
      ],
      ticket: { queueNumber: "A002", issuedAt: iso(nowMs), expiresAt: iso(nowMs + PIN_TTL_MS) },
    },
    { status: "wrong_amount", payments: [{ amountVnd: 50_000, at: iso(nowMs - 1000), ref: "T4" }] },
    { status: "expired" },
    { status: "cancelled" },
  ];

  for (let i = 0; i < 12; i++) {
    const st = statuses[i % statuses.length];
    const pkg = pkgs[i % pkgs.length];
    const id = `seed-${i}`;
    const pin = st.status === "paid" ? "123456" : undefined;
    push(
      baseOrder(id, `D${code++}`, pkg.id, pkg.priceVnd, nowMs - i * 180_000, {
        ...st,
        payments: st.payments ?? [],
      }),
      pin,
    );
  }

  return { orders: orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), pins, nextCode: code, nextQueue: queue };
}