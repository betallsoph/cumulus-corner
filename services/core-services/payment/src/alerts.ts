/** What the area manager and the shop owner are told: cash differences and skipped checklist items. */
import type { ChecklistKind, CheckName, SkipReason } from "./checks.ts";
import type { Ctx } from "./context.ts";
import type { Tx } from "./db.ts";
import { invalidRequest } from "./errors.ts";
import { newId } from "./ids.ts";
import { dayRange } from "./time.ts";

interface Told {
  id: string;
  shop_code: string;
  note: string | null;
  recipients: string[];
  created_at: Date;
}
interface DifferenceRow extends Told {
  type: "close" | "handover";
  shift_id: string;
  expected_amount_vnd: number;
  counted_amount_vnd: number;
  difference_vnd: number;
}
interface SkipRow extends Told {
  type: "checklist_skip";
  checklist: ChecklistKind;
  check_name: CheckName;
  subject: string | null;
  skip_reason: SkipReason;
  staff_name: string;
}

const told = (a: Told) => ({ note: a.note, recipients: a.recipients, createdAt: a.created_at.toISOString() });

const differenceJson = (a: DifferenceRow) => ({
  id: a.id,
  shiftId: a.shift_id,
  shopCode: a.shop_code,
  type: a.type,
  expectedAmountVnd: a.expected_amount_vnd,
  countedAmountVnd: a.counted_amount_vnd,
  differenceVnd: a.difference_vnd,
  ...told(a),
});
const skipJson = (a: SkipRow) => ({
  id: a.id,
  shopCode: a.shop_code,
  type: a.type,
  checklist: a.checklist,
  check: a.check_name,
  subject: a.subject,
  reason: a.skip_reason,
  staffName: a.staff_name,
  ...told(a),
});
export type DifferenceAlert = ReturnType<typeof differenceJson>;
export type SkipAlert = ReturnType<typeof skipJson>;

export async function reportDifference(
  ctx: Ctx,
  tx: Tx,
  a: { shiftId: string; type: "close" | "handover"; expected: number; counted: number; note: string | null },
): Promise<DifferenceAlert> {
  const { rows } = await tx.query<DifferenceRow>(
    `INSERT INTO discrepancy_alerts (id, shop_code, shift_id, type, expected_amount_vnd, counted_amount_vnd,
       difference_vnd, note, recipients, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      newId("alr"), ctx.settings.shop.code, a.shiftId, a.type, a.expected, a.counted, a.counted - a.expected,
      a.note, JSON.stringify(ctx.settings.reportRecipients), ctx.clock(),
    ],
  );
  const alert = differenceJson(rows[0]!);
  tx.afterCommit(() => ctx.live.enqueue(async () => ctx.live.toStaff("alert", alert)));
  return alert;
}

export async function reportSkip(
  ctx: Ctx,
  tx: Tx,
  a: {
    runId: string;
    checklist: ChecklistKind;
    check: CheckName;
    subject: string | null;
    reason: SkipReason;
    staffName: string;
    note: string | null;
  },
): Promise<void> {
  const { rows } = await tx.query<SkipRow>(
    `INSERT INTO discrepancy_alerts (id, shop_code, type, checklist_run_id, checklist, check_name, subject, skip_reason,
       staff_name, note, recipients, created_at)
     VALUES ($1, $2, 'checklist_skip', $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
    [
      newId("alr"), ctx.settings.shop.code, a.runId, a.checklist, a.check, a.subject, a.reason, a.staffName, a.note,
      JSON.stringify(ctx.settings.reportRecipients), ctx.clock(),
    ],
  );
  const alert = skipJson(rows[0]!);
  tx.afterCommit(() => ctx.live.enqueue(async () => ctx.live.toStaff("alert", alert)));
}

export async function listAlerts(ctx: Ctx, day: string): Promise<(DifferenceAlert | SkipAlert)[]> {
  const range = dayRange(day);
  if (!range) throw invalidRequest("day must be YYYY-MM-DD");
  const { rows } = await ctx.pool.query<DifferenceRow | SkipRow>(
    `SELECT * FROM discrepancy_alerts WHERE shop_code = $1 AND created_at >= $2 AND created_at < $3 ORDER BY created_at`,
    [ctx.settings.shop.code, range.from, range.to],
  );
  return rows.map((a) => (a.type === "checklist_skip" ? skipJson(a) : differenceJson(a)));
}
