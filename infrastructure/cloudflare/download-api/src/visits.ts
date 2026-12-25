import type { Kind } from "./check.ts";
import type { Db, Queryable } from "./db.ts";
import { visitNotFound } from "./errors.ts";
import { sha256 } from "./secrets.ts";
import type { Storage } from "./storage.ts";

export interface Ctx {
  db: Db;
  storage: Storage;
  settings: Settings;
}
export interface Settings {
  /** How long photos stay after the page opened. */
  keepDays: number;
  /** How long a link to a photo works. The page asks for new ones every time it is opened. */
  linkHours: number;
}

export type Status = "processing" | "ready" | "locked" | "expired";

export interface Visit {
  id: string;
  booth_number: number;
  lang: "vi" | "en";
  shot_at: Date;
  digital_unlocked: boolean;
  zip_bytes: number | null;
  ready_at: Date | null;
  expires_at: Date;
  expired: boolean;
}
export interface FileRow {
  name: string;
  kind: Kind;
  content_type: string;
  width: number;
  height: number;
  bytes: number;
  thumb_bytes: number;
  preview_bytes: number;
}

/**
 * The database clock decides what has expired. It also keeps these reads out of Hyperdrive's cache, which
 * never stores a query with now(): a visit that was just unlocked must not look locked for another minute.
 */
export const VISIT = `v.id, v.booth_number, v.lang, v.shot_at, v.digital_unlocked, v.zip_bytes, v.ready_at,
  v.expires_at, v.expires_at <= now() AS expired`;

export function statusOf(v: Visit): Status {
  if (v.expired) return "expired";
  if (!v.ready_at) return "processing";
  return v.digital_unlocked ? "ready" : "locked";
}

export async function filesOf(db: Pick<Db, "rows">, visitId: string): Promise<FileRow[]> {
  return db.rows<FileRow>(
    `SELECT name, kind, content_type, width, height, bytes, thumb_bytes, preview_bytes
       FROM media.files WHERE visit_id = $1 ORDER BY position`,
    [visitId],
  );
}

export const folderOf = (visitId: string) => `visits/${visitId}/`;
export const originalKey = (id: string, name: string) => `${folderOf(id)}original/${name}`;
export const thumbKey = (id: string, name: string) => `${folderOf(id)}thumb/${name}.jpg`;
export const previewKey = (id: string, name: string) => `${folderOf(id)}preview/${name}.jpg`;
export const zipKey = (id: string) => `${folderOf(id)}all.zip`;

const OWN_VISIT = `SELECT ${VISIT} FROM media.visits v WHERE v.code_hash = $1 AND v.shop_code = $2`;

/** A visit of this shop. */
export async function ownVisit(db: Pick<Db, "rows">, shop: string, code: string): Promise<Visit> {
  const [visit] = await db.rows<Visit>(OWN_VISIT, [sha256(code), shop]);
  if (!visit) throw visitNotFound();
  return visit;
}

/** The same, held until the write is over so that two calls about it take turns. */
export async function holdVisit(tx: Queryable, shop: string, code: string): Promise<Visit> {
  const { rows } = await tx.query<Visit>(`${OWN_VISIT} FOR UPDATE`, [sha256(code), shop]);
  if (!rows[0]) throw visitNotFound();
  return rows[0];
}

/** Deletes the files of visits whose time is over. Running it late or twice is harmless. */
export async function cleanExpired(ctx: Ctx, atMost = 200): Promise<{ cleaned: number; failed: number }> {
  // One request to storage per object: 200 visits stay well under the 10,000 a Worker may make in one run.
  const visits = await ctx.db.rows<{ id: string }>(
    `SELECT id FROM media.visits WHERE files_deleted_at IS NULL AND expires_at <= now() ORDER BY expires_at LIMIT $1`,
    [atMost],
  );
  let failed = 0;
  for (const { id } of visits) {
    try {
      for (const key of (await ctx.storage.list(folderOf(id))).keys()) await ctx.storage.remove(key);
      await ctx.db.tx(async (tx) => {
        await tx.query("DELETE FROM media.files WHERE visit_id = $1", [id]);
        await tx.query("UPDATE media.visits SET files_deleted_at = now(), zip_bytes = NULL WHERE id = $1", [id]);
      });
    } catch (err) {
      // One bad visit must not keep the others; tomorrow's run tries it again.
      failed++;
      console.error("could not clean a visit", { id, error: String(err) });
    }
  }
  return { cleaned: visits.length - failed, failed };
}
