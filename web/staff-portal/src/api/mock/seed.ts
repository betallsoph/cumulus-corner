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
    const zaloRows: Array<{ id: string; code: string; pkg: string; offset: number }> = [
      { id: "zf-1", code: "D417", pkg: "cap-doi", offset: 300_000 },
      { id: "zf-2", code: "D418", pkg: "nhom-ban", offset: 240_000 },
      { id: "zf-3", code: "D419", pkg: "hoc-sinh", offset: 180_000 },
    ];
    for (const row of zaloRows) {
      const amt = price(row.pkg);
      push(
        baseOrder(row.id, row.code, row.pkg, amt, nowMs - row.offset, {
          status: "paid",
          zalo: "failed",
          payments: [{ amountVnd: amt, at: iso(nowMs - row.offset + 20_000), ref: `TXZ-${row.code}` }],
          ticket: {
            queueNumber: `A0${row.code.slice(-2)}`,
            issuedAt: iso(nowMs - row.offset + 30_000),
            expiresAt: iso(nowMs - row.offset + 30_000 + PIN_TTL_MS),
          },
        }),
        `${row.code.slice(-3)}913`,
      );
    }
    return { orders, pins, nextCode: code, nextQueue: queue };
  }

  if (cfg.name === "hub-down") {
    push(
      baseOrder("hub-cash", "D701", "cap-doi", price("cap-doi"), nowMs - 120_000, {
        status: "awaiting_cash",
        method: "cash",
      }),
    );
    return { orders, pins, nextCode: code + 1, nextQueue: queue };
  }

  if (cfg.name === "conflict") {
    push(
      baseOrder("conflict-cash", "D900", "hoc-sinh", price("hoc-sinh"), nowMs - 60_000, {
        status: "awaiting_cash",
        method: "cash",
        expiresAt: iso(nowMs + 2_000),
      }),
    );
    return { orders, pins, nextCode: code + 1, nextQueue: queue };
  }

  const wantsDemoMix = ["demo", "bank-off", "stream-down", "ipad-offline", "two-ipads"].includes(
    cfg.name,
  );
  if (!wantsDemoMix) {
    return { orders, pins, nextCode: code, nextQueue: queue };
  }

  const repeatRound = (id: string) => {
    const full = price(id);
    const amountVnd = Math.floor((full * (100 - catalog.repeatPercentOff)) / 100 / 1000) * 1000;
    return { amountVnd, discountVnd: full - amountVnd };
  };

  type DemoRow = {
    pkgId: string;
    status: StaffOrder["status"];
    partial?: Partial<StaffOrder>;
    pin?: string;
  };

  const demoRows: DemoRow[] = [
    { pkgId: "hoc-sinh", status: "awaiting_payment" },
    { pkgId: "cap-doi", status: "awaiting_cash", partial: { method: "cash" } },
    { pkgId: "nhom-ban", status: "paid", pin: "111222" },
    {
      pkgId: "vip-dem",
      status: "paid_late",
      partial: {
        payments: [{ amountVnd: price("vip-dem"), at: iso(nowMs - 50_000), ref: "T-late1" }],
      },
    },
    {
      pkgId: "thuong-luu",
      status: "duplicate",
      partial: {
        needsAction: true,
        payments: [
          { amountVnd: price("thuong-luu"), at: iso(nowMs - 40_000), ref: "T-d1" },
          { amountVnd: price("thuong-luu"), at: iso(nowMs - 35_000), ref: "T-d2" },
        ],
        ticket: { queueNumber: "A002", issuedAt: iso(nowMs - 30_000), expiresAt: iso(nowMs - 30_000 + PIN_TTL_MS) },
      },
      pin: "333444",
    },
    {
      pkgId: "cap-doi",
      status: "wrong_amount",
      partial: {
        payments: [{ amountVnd: price("cap-doi") - 10_000, at: iso(nowMs - 45_000), ref: "T-wrong" }],
      },
    },
    { pkgId: "hoc-sinh", status: "expired", partial: { expiresAt: iso(nowMs - 60_000) } },
    { pkgId: "nhom-ban", status: "cancelled" },
    { pkgId: "cap-doi", status: "awaiting_payment" },
    {
      pkgId: "hoc-sinh",
      status: "awaiting_cash",
      partial: { method: "cash", ...repeatRound("hoc-sinh") },
    },
    { pkgId: "vip-dem", status: "paid", pin: "555666" },
    {
      pkgId: "nhom-ban",
      status: "paid_late",
      partial: {
        payments: [{ amountVnd: price("nhom-ban"), at: iso(nowMs - 70_000), ref: "T-late2" }],
      },
    },
    {
      pkgId: "cap-doi",
      status: "paid",
      partial: {
        ticket: {
          queueNumber: "A013",
          issuedAt: iso(nowMs - 1_140_000),
          expiresAt: iso(nowMs - 1_140_000 + PIN_TTL_MS),
          usedAt: iso(nowMs - 300_000),
          usedByBooth: 1,
        },
      },
    },
    { pkgId: "thuong-luu", status: "awaiting_payment" },
    { pkgId: "hoc-sinh", status: "paid", pin: "999000" },
    {
      pkgId: "vip-dem",
      status: "wrong_amount",
      partial: {
        payments: [{ amountVnd: price("vip-dem") - 20_000, at: iso(nowMs - 80_000), ref: "T-w2" }],
      },
    },
    { pkgId: "cap-doi", status: "expired", partial: { expiresAt: iso(nowMs - 90_000) } },
    { pkgId: "nhom-ban", status: "cancelled" },
    { pkgId: "hoc-sinh", status: "awaiting_payment" },
    { pkgId: "cap-doi", status: "awaiting_cash", partial: { method: "cash" } },
    {
      pkgId: "thuong-luu",
      status: "duplicate",
      partial: {
        needsAction: true,
        payments: [
          { amountVnd: price("thuong-luu"), at: iso(nowMs - 100_000), ref: "T-dup3" },
          { amountVnd: price("thuong-luu"), at: iso(nowMs - 95_000), ref: "T-dup4" },
        ],
        ticket: { queueNumber: "A021", issuedAt: iso(nowMs - 90_000), expiresAt: iso(nowMs - 90_000 + PIN_TTL_MS) },
      },
      pin: "121212",
    },
  ];

  for (let i = 0; i < demoRows.length; i++) {
    const row = demoRows[i]!;
    const amt = price(row.pkgId);
    const createdMs = nowMs - (i + 1) * 90_000;
    const partial = row.partial ?? {};
    const withTicket =
      row.status === "paid" || (row.status === "duplicate" && partial.ticket)
        ? {
            ticket:
              partial.ticket ??
              ({
                queueNumber: `A${String(queue + i).padStart(3, "0")}`,
                issuedAt: iso(createdMs + 30_000),
                expiresAt: iso(createdMs + 30_000 + PIN_TTL_MS),
              } as StaffOrder["ticket"]),
          }
        : {};
    const orderCode = `D${code}`;
    code += 1;
    const paidBankPayment =
      row.status === "paid"
        ? [
            {
              amountVnd: amt,
              at: iso(createdMs + 20_000),
              ref: `TP${orderCode}`,
            },
          ]
        : null;
    push(
      baseOrder(`seed-${i}`, orderCode, row.pkgId, amt, createdMs, {
        ...partial,
        status: row.status,
        ...withTicket,
        payments: partial.payments ?? paidBankPayment ?? [],
      }),
      row.pin,
    );
  }

  return { orders: orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), pins, nextCode: code, nextQueue: queue + demoRows.length };
}