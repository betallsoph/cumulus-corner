import type { Ctx } from "./context.ts";
import { withTx, type Queryable, type Tx } from "./db.ts";
import { ApiError, invalidRequest, noOpenShift } from "./errors.ts";
import { newId } from "./ids.ts";
import { dayRange } from "./time.ts";

export interface ShiftRow {
  id: string;
  shop_code: string;
  staff_name: string;
  opened_at: Date;
  opening_amount_vnd: number;
  closed_at: Date | null;
  counted_amount_vnd: number | null;
  expected_amount_vnd: number | null;
  difference_vnd: number | null;
  note: string | null;
}
interface ShiftView extends ShiftRow {
  collected: number;
}
interface CashRow {
  at: Date;
  amount_vnd: number;
  source: CashSource;
  reference_id: string;
}
interface AlertRow {
  id: string;
  shop_code: string;
  shift_id: string;
  type: "close" | "handover";
  expected_amount_vnd: number;
  counted_amount_vnd: number;
  difference_vnd: number;
  note: string | null;
  recipients: string[];
  created_at: Date;
}
export type CashSource = "ticket_order" | "manual_ticket" | "addon";
export type Level = "match" | "small" | "alert";

const SHIFT_VIEW = `
  SELECT s.*, (SELECT coalesce(sum(amount_vnd), 0)::bigint FROM cash_entries e WHERE e.shift_id = s.id) AS collected
    FROM shifts s`;

function shiftJson(s: ShiftView) {
  const closed = s.closed_at !== null;
  return {
    id: s.id,
    shopCode: s.shop_code,
    staffName: s.staff_name,
    openedAt: s.opened_at.toISOString(),
    openingAmountVnd: s.opening_amount_vnd,
    closedAt: s.closed_at?.toISOString() ?? null,
    countedAmountVnd: s.counted_amount_vnd,
    note: s.note,
    status: closed ? "closed" : "open",
    cashCollectedVnd: s.collected,
    expectedAmountVnd: closed ? s.expected_amount_vnd : s.opening_amount_vnd + s.collected,
    differenceVnd: s.difference_vnd,
  };
}

const entryJson = (e: CashRow) => ({
  at: e.at.toISOString(),
  amountVnd: e.amount_vnd,
  source: e.source,
  referenceId: e.reference_id,
});

const alertJson = (a: AlertRow) => ({
  id: a.id,
  shiftId: a.shift_id,
  shopCode: a.shop_code,
  type: a.type,
  expectedAmountVnd: a.expected_amount_vnd,
  countedAmountVnd: a.counted_amount_vnd,
  differenceVnd: a.difference_vnd,
  note: a.note,
  recipients: a.recipients,
  createdAt: a.created_at.toISOString(),
});

export type Shift = ReturnType<typeof shiftJson>;
export type Alert = ReturnType<typeof alertJson>;

export function differenceLevel(threshold: number, diff: number): Level {
  if (diff === 0) return "match";
  return Math.abs(diff) >= threshold ? "alert" : "small";
}

/**
 * Holds the open shift so it cannot close while money is being added. Always taken before the
 * order row, so two writes never wait for each other in a circle.
 */
export async function lockOpenShift(ctx: Ctx, tx: Tx): Promise<ShiftRow | null> {
  const { rows } = await tx.query<ShiftRow>(
    "SELECT * FROM shifts WHERE shop_code = $1 AND closed_at IS NULL FOR SHARE",
    [ctx.settings.shop.code],
  );
  return rows[0] ?? null;
}

export async function addCashEntry(
  ctx: Ctx,
  tx: Tx,
  shiftId: string,
  amountVnd: number,
  source: CashSource,
  referenceId: string,
): Promise<void> {
  await tx.query(
    "INSERT INTO cash_entries (shop_code, shift_id, at, amount_vnd, source, reference_id) VALUES ($1, $2, $3, $4, $5, $6)",
    [ctx.settings.shop.code, shiftId, ctx.clock(), amountVnd, source, referenceId],
  );
}

async function entriesOf(q: Queryable, shiftId: string) {
  const { rows } = await q.query<CashRow>("SELECT * FROM cash_entries WHERE shift_id = $1 ORDER BY id", [shiftId]);
  return rows.map(entryJson);
}

export async function shiftState(ctx: Ctx) {
  const shop = ctx.settings.shop.code;
  const open = (await ctx.pool.query<ShiftView>(`${SHIFT_VIEW} WHERE shop_code = $1 AND closed_at IS NULL`, [shop])).rows[0];
  const last = (
    await ctx.pool.query<ShiftView>(
      `${SHIFT_VIEW} WHERE shop_code = $1 AND closed_at IS NOT NULL ORDER BY closed_at DESC LIMIT 1`,
      [shop],
    )
  ).rows[0];
  const entries = open ? await entriesOf(ctx.pool, open.id) : [];
  return {
    shift: open ? shiftJson(open) : null,
    lastClosed: last ? shiftJson(last) : null,
    entries,
    cashCollectedVnd: entries.reduce((sum, e) => sum + e.amountVnd, 0),
  };
}

export function queueShiftState(ctx: Ctx, tx: Tx): void {
  tx.afterCommit(() => ctx.live.enqueue(async () => ctx.live.toStaff("shift", await shiftState(ctx))));
}

async function report(
  ctx: Ctx,
  tx: Tx,
  a: { shiftId: string; type: "close" | "handover"; expected: number; counted: number; note: string | null },
): Promise<Alert> {
  const { rows } = await tx.query<AlertRow>(
    `INSERT INTO discrepancy_alerts (id, shop_code, shift_id, type, expected_amount_vnd, counted_amount_vnd,
       difference_vnd, note, recipients, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      newId("alr"), ctx.settings.shop.code, a.shiftId, a.type, a.expected, a.counted, a.counted - a.expected,
      a.note, JSON.stringify(ctx.settings.reportRecipients), ctx.clock(),
    ],
  );
  const alert = alertJson(rows[0]!);
  tx.afterCommit(() => ctx.live.enqueue(async () => ctx.live.toStaff("alert", alert)));
  return alert;
}

/** Counts the drawer against what the previous shift left in it. */
export async function openShift(ctx: Ctx, staffName: string, openingAmountVnd: number): Promise<Shift> {
  const shop = ctx.settings.shop.code;
  const id = newId("shf");
  await withTx(ctx.pool, async (tx) => {
    const last = (
      await tx.query<ShiftRow>(
        "SELECT * FROM shifts WHERE shop_code = $1 AND closed_at IS NOT NULL ORDER BY closed_at DESC LIMIT 1",
        [shop],
      )
    ).rows[0];
    const previous = last?.counted_amount_vnd ?? null;
    const diff = previous === null ? null : openingAmountVnd - previous;
    const { rowCount } = await tx.query(
      `INSERT INTO shifts (id, shop_code, staff_name, opened_at, opening_amount_vnd, handover_diff_vnd)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (shop_code) WHERE closed_at IS NULL DO NOTHING`,
      [id, shop, staffName, ctx.clock(), openingAmountVnd, diff],
    );
    if (rowCount === 0) throw new ApiError(409, "shift_already_open", "a shift is already open");
    if (previous !== null && differenceLevel(ctx.settings.discrepancyThresholdVnd, diff!) === "alert") {
      await report(ctx, tx, { shiftId: id, type: "handover", expected: previous, counted: openingAmountVnd, note: null });
    }
    queueShiftState(ctx, tx);
  });
  return shiftJson((await ctx.pool.query<ShiftView>(`${SHIFT_VIEW} WHERE id = $1`, [id])).rows[0]!);
}

export async function closeShift(ctx: Ctx, countedAmountVnd: number, note: string | null) {
  const result = await withTx(ctx.pool, async (tx) => {
    // FOR UPDATE waits for cash that is being confirmed right now, so it is counted in.
    const open = (
      await tx.query<ShiftRow>("SELECT * FROM shifts WHERE shop_code = $1 AND closed_at IS NULL FOR UPDATE", [
        ctx.settings.shop.code,
      ])
    ).rows[0];
    if (!open) throw noOpenShift();
    const entries = await entriesOf(tx, open.id);
    const expected = entries.reduce((sum, e) => sum + e.amountVnd, open.opening_amount_vnd);
    const diff = countedAmountVnd - expected;
    const level = differenceLevel(ctx.settings.discrepancyThresholdVnd, diff);
    await tx.query(
      `UPDATE shifts SET closed_at = $2, counted_amount_vnd = $3, expected_amount_vnd = $4, difference_vnd = $5, note = $6
        WHERE id = $1`,
      [open.id, ctx.clock(), countedAmountVnd, expected, diff, note],
    );
    const alert =
      level === "alert"
        ? await report(ctx, tx, { shiftId: open.id, type: "close", expected, counted: countedAmountVnd, note })
        : null;
    queueShiftState(ctx, tx);
    const shift = (await tx.query<ShiftView>(`${SHIFT_VIEW} WHERE id = $1`, [open.id])).rows[0]!;
    return {
      shift: shiftJson(shift),
      expectedAmountVnd: expected,
      countedAmountVnd,
      differenceVnd: diff,
      level,
      entries,
      alert,
    };
  });
  return result;
}

export async function listShifts(ctx: Ctx, day: string): Promise<Shift[]> {
  const range = dayRange(day);
  if (!range) throw invalidRequest("day must be YYYY-MM-DD");
  const { rows } = await ctx.pool.query<ShiftView>(
    `${SHIFT_VIEW} WHERE shop_code = $1 AND opened_at >= $2 AND opened_at < $3 ORDER BY opened_at`,
    [ctx.settings.shop.code, range.from, range.to],
  );
  return rows.map(shiftJson);
}

export async function listAlerts(ctx: Ctx, day: string): Promise<Alert[]> {
  const range = dayRange(day);
  if (!range) throw invalidRequest("day must be YYYY-MM-DD");
  const { rows } = await ctx.pool.query<AlertRow>(
    `SELECT * FROM discrepancy_alerts WHERE shop_code = $1 AND created_at >= $2 AND created_at < $3 ORDER BY created_at`,
    [ctx.settings.shop.code, range.from, range.to],
  );
  return rows.map(alertJson);
}
