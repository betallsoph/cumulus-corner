/** What the shop's checklists ask: shared-contracts/api/media.md, section 2.1. */
import type { Cloud } from "./cloud.ts";
import type { Ctx } from "./context.ts";

/** Whoever asks is waiting too, so the cloud gets little time to answer. */
const ASK_MS = 2_000;

export interface MediaOutbox {
  cloud: "reachable" | "unreachable" | "not_connected";
  lastCloudAnswerAt: string | null;
  waiting: number;
  failed: number;
  receiving: number;
  booths: { boothNumber: number; sessionId: string | null; completedAt: string }[];
}

/** `before` counts only visits that were completed before then, e.g. the ones of yesterday. */
export async function readOutbox(ctx: Ctx, cloud: Cloud | null, before: string | null): Promise<MediaOutbox> {
  const [reached, left, last] = await Promise.all([
    cloud ? cloud.answers(ASK_MS) : null,
    ctx.pool.query<{ waiting: number; failed: number; receiving: number }>(
      `SELECT count(*) FILTER (WHERE completed_at < coalesce($1::timestamptz, 'infinity')) AS waiting,
              count(*) FILTER (WHERE completed_at < coalesce($1::timestamptz, 'infinity') AND retry_at IS NOT NULL) AS failed,
              -- A booth that was still sending a day later has given up, or was only a test.
              count(*) FILTER (WHERE completed_at IS NULL AND created_at > now() - interval '1 day') AS receiving
         FROM media.visits WHERE uploaded_at IS NULL`,
      [before],
    ),
    // The newest by the booth's own clock: after a cut an older visit may arrive last.
    ctx.pool.query<{ booth_number: number; session_id: string | null; completed_at: Date }>(
      `SELECT DISTINCT ON (booth_number) booth_number, session_id, completed_at
         FROM media.visits WHERE completed_at IS NOT NULL ORDER BY booth_number, shot_at DESC, completed_at DESC`,
    ),
  ]);
  return {
    cloud: reached === null ? "not_connected" : reached ? "reachable" : "unreachable",
    lastCloudAnswerAt: cloud?.lastAnswerAt?.toISOString() ?? null,
    ...left.rows[0]!,
    booths: last.rows.map((r) => ({
      boothNumber: r.booth_number,
      sessionId: r.session_id,
      completedAt: r.completed_at.toISOString(),
    })),
  };
}
