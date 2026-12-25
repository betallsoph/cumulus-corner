import type { Ctx } from "./context.ts";

/** Makes room on the shop's disk. Photos that did not reach the cloud are never touched, however old they are. */
export async function cleanOnce(ctx: Ctx): Promise<void> {
  const { pool, disk, log, settings } = ctx;
  const { localDays, unfinishedDays } = settings.keep;
  const { rows: safe } = await pool.query<{ id: string }>(
    `SELECT id FROM media.visits WHERE files_deleted_at IS NULL AND uploaded_at < now() - make_interval(secs => $1)`,
    [localDays * 86_400],
  );
  for (const { id } of safe) {
    await disk.removeVisit(id);
    await pool.query("UPDATE media.visits SET files_deleted_at = now() WHERE id = $1", [id]);
  }

  // The booth never said "complete". It has the photos itself and had days to send them again.
  const { rows: unfinished } = await pool.query<{ id: string }>(
    "SELECT id FROM media.visits WHERE completed_at IS NULL AND created_at < now() - make_interval(secs => $1)",
    [unfinishedDays * 86_400],
  );
  for (const { id } of unfinished) {
    await disk.removeVisit(id);
    await pool.query("DELETE FROM media.visits WHERE id = $1", [id]);
  }
  if (unfinished.length > 0) log.warn({ visits: unfinished.length }, "removed visits that were never completed");

  // Nothing can happen to a visit any more once its link has ended, so the shop forgets the code.
  await pool.query("DELETE FROM media.visits WHERE files_deleted_at IS NOT NULL AND expires_at < now()");
}
