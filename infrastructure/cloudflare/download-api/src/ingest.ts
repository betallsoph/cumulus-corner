/** What the shop server calls: shared-contracts/api/media.md, section 3. */
import type { CloudFile, CloudVisit, UploadRequest } from "./check.ts";
import { ApiError, visitNotFound } from "./errors.ts";
import { sha256, shopOfKey } from "./secrets.ts";
import {
  filesOf, folderOf, holdVisit, originalKey, ownVisit, previewKey, statusOf, thumbKey, VISIT, zipKey,
  type Ctx, type Status, type Visit,
} from "./visits.ts";

const UPLOAD_SECONDS = 3600;

export interface CloudVisitState {
  status: Status;
  expiresAt: string;
}
const stateOf = (v: Visit): CloudVisitState => ({ status: statusOf(v), expiresAt: v.expires_at.toISOString() });

export async function findShop(ctx: Ctx, key: string): Promise<string | null> {
  const shops = await ctx.db.rows<{ code: string; key_hash: Buffer }>(
    "SELECT code, key_hash FROM media.shops WHERE revoked_at IS NULL OR revoked_at > now()",
  );
  return shopOfKey(key, shops);
}

export async function putVisit(ctx: Ctx, shop: string, code: string, visit: CloudVisit) {
  // A visit that never opened gets a fresh keep time: the shop may have been offline for long.
  const [row] = await ctx.db.rows<Visit & { created: boolean }>(
    `INSERT INTO media.visits AS v (code_hash, shop_code, booth_number, lang, shot_at, digital_unlocked, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, now() + make_interval(days => $7))
     ON CONFLICT (code_hash) DO UPDATE SET
       booth_number = excluded.booth_number, lang = excluded.lang, shot_at = excluded.shot_at,
       digital_unlocked = v.digital_unlocked OR excluded.digital_unlocked,
       expires_at = CASE WHEN v.ready_at IS NULL THEN excluded.expires_at ELSE v.expires_at END,
       files_deleted_at = CASE WHEN v.ready_at IS NULL THEN NULL ELSE v.files_deleted_at END
     WHERE v.shop_code = excluded.shop_code
     RETURNING ${VISIT}, (v.xmax = 0) AS created`, // xmax is 0 only on a row that was just inserted
    [sha256(code), shop, visit.boothNumber, visit.lang, visit.shotAt, visit.digitalIncluded, ctx.settings.keepDays],
  );
  if (!row) throw new ApiError(409, "visit_conflict", "another shop uses this code");
  return { created: row.created, state: stateOf(row) };
}

interface Wanted {
  key: string;
  bytes: number;
  headers: Record<string, string>;
}

/** Everything that must be in storage before the page opens, in the order to upload it: large things last. */
function wanted(v: Pick<Visit, "id" | "shot_at">, files: Sizes[], zipBytes: number): Wanted[] {
  const jpeg = { "content-type": "image/jpeg" };
  const small = files.filter((f) => !f.content_type.startsWith("video/"));
  const day = new Date(v.shot_at.getTime() + 7 * 3600_000).toISOString().slice(0, 10); // Vietnam time
  const originals = (list: Sizes[]) =>
    list.map((f) => ({ key: originalKey(v.id, f.name), bytes: f.bytes, headers: { "content-type": f.content_type } }));
  return [
    ...files.map((f) => ({ key: thumbKey(v.id, f.name), bytes: f.thumb_bytes, headers: jpeg })),
    ...files.map((f) => ({ key: previewKey(v.id, f.name), bytes: f.preview_bytes, headers: jpeg })),
    ...originals(small),
    ...originals(files.filter((f) => !small.includes(f))),
    {
      key: zipKey(v.id),
      bytes: zipBytes,
      // Makes phones save it under this name instead of trying to open it.
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="cumulus-corner-${day}.zip"`,
      },
    },
  ];
}
type Sizes = { name: string; content_type: string; bytes: number; thumb_bytes: number; preview_bytes: number };

async function missing(ctx: Ctx, visitId: string, all: Wanted[]): Promise<Wanted[]> {
  const there = await ctx.storage.list(folderOf(visitId));
  return all.filter((o) => there.get(o.key) !== o.bytes);
}

export async function createUploads(ctx: Ctx, shop: string, code: string, { files, zip }: UploadRequest) {
  const visit = await ctx.db.tx(async (tx) => {
    const v = await holdVisit(tx, shop, code);
    if (v.ready_at) throw new ApiError(409, "visit_ready", "this visit is already open");
    await tx.query("DELETE FROM media.files WHERE visit_id = $1", [v.id]);
    await tx.query(
      `INSERT INTO media.files (visit_id, position, name, kind, content_type, width, height, bytes, thumb_bytes, preview_bytes)
       SELECT $1, f.* FROM unnest($2::int[], $3::text[], $4::text[], $5::text[], $6::int[], $7::int[], $8::bigint[],
         $9::bigint[], $10::bigint[]) AS f`,
      [
        v.id, files.map((_, i) => i), files.map((f) => f.name), files.map((f) => f.kind),
        files.map((f) => f.contentType), files.map((f) => f.width), files.map((f) => f.height),
        files.map((f) => f.bytes), files.map((f) => f.thumb.bytes), files.map((f) => f.preview.bytes),
      ],
    );
    await tx.query("UPDATE media.visits SET zip_bytes = $2 WHERE id = $1", [v.id, zip.bytes]);
    return v;
  });
  const expiresAt = new Date(Date.now() + UPLOAD_SECONDS * 1000).toISOString();
  const uploads = [];
  for (const o of await missing(ctx, visit.id, wanted(visit, files.map(sizes), zip.bytes))) {
    const url = await ctx.storage.uploadLink(o.key, o.headers, UPLOAD_SECONDS);
    uploads.push({ key: o.key, url, headers: o.headers, expiresAt });
  }
  return { uploads };
}
const sizes = (f: CloudFile): Sizes => ({
  name: f.name, content_type: f.contentType, bytes: f.bytes, thumb_bytes: f.thumb.bytes, preview_bytes: f.preview.bytes,
});

export async function markReady(ctx: Ctx, shop: string, code: string): Promise<CloudVisitState> {
  const v = await ownVisit(ctx.db, shop, code);
  if (v.ready_at) return stateOf(v);
  const files = await filesOf(ctx.db, v.id);
  if (files.length === 0 || !v.zip_bytes) throw new ApiError(409, "files_missing", "no files were announced");
  const gaps = await missing(ctx, v.id, wanted(v, files, v.zip_bytes));
  if (gaps.length > 0) throw new ApiError(409, "files_missing", `${gaps.length} objects are not in storage`);
  const [opened] = await ctx.db.rows<Visit>(
    `UPDATE media.visits v SET ready_at = now(), expires_at = now() + make_interval(days => $2)
      WHERE v.id = $1 AND v.ready_at IS NULL RETURNING ${VISIT}`,
    [v.id, ctx.settings.keepDays],
  );
  return stateOf(opened ?? (await ownVisit(ctx.db, shop, code)));
}

export async function unlockVisit(ctx: Ctx, shop: string, code: string): Promise<CloudVisitState> {
  const [visit] = await ctx.db.rows<Visit>(
    `UPDATE media.visits v SET digital_unlocked = true WHERE v.code_hash = $1 AND v.shop_code = $2 RETURNING ${VISIT}`,
    [sha256(code), shop],
  );
  if (!visit) throw visitNotFound();
  return stateOf(visit);
}
