/** What the customer's page calls: shared-contracts/api/download.md. */
import { ApiError, visitNotFound } from "./errors.ts";
import { sha256 } from "./secrets.ts";
import { filesOf, originalKey, previewKey, statusOf, thumbKey, VISIT, zipKey, type Ctx, type FileRow, type Visit } from "./visits.ts";

/** Long side of the watermarked preview, see media.md section 3. */
const PREVIEW_SIDE = 1280;

async function findVisit(ctx: Ctx, code: string): Promise<Visit> {
  // An index search by hash: how long it takes says nothing about the code itself.
  const [visit] = await ctx.db.rows<Visit>(`SELECT ${VISIT} FROM media.visits v WHERE v.code_hash = $1`, [sha256(code)]);
  if (!visit) throw visitNotFound();
  return visit;
}

export async function getSession(ctx: Ctx, code: string) {
  const visit = await findVisit(ctx, code);
  const status = statusOf(visit);
  const session = {
    status,
    shotAt: visit.shot_at.toISOString(),
    expiresAt: visit.expires_at.toISOString(),
    boothNumber: visit.booth_number,
    lang: visit.lang,
    files: [] as Awaited<ReturnType<typeof openFile>>[],
    zip: null as { url: string; bytes: number } | null,
    // Buying on this page is not open yet, see startUnlock. The page then sends the customer to the counter.
    unlock: null,
  };
  if (status !== "ready" && status !== "locked") return session;

  // A link never outlives the visit it belongs to.
  const left = (visit.expires_at.getTime() - Date.now()) / 1000;
  const seconds = Math.max(60, Math.min(ctx.settings.linkHours * 3600, left));
  const show = status === "ready" ? openFile : lockedFile;
  for (const file of await filesOf(ctx.db, visit.id)) session.files.push(await show(ctx, visit.id, file, seconds));
  if (status === "ready" && visit.zip_bytes) {
    session.zip = { url: await ctx.storage.downloadLink(zipKey(visit.id), seconds), bytes: visit.zip_bytes };
  }
  return session;
}

async function openFile(ctx: Ctx, id: string, f: FileRow, seconds: number) {
  return {
    id: f.name,
    kind: f.kind,
    url: await ctx.storage.downloadLink(originalKey(id, f.name), seconds),
    thumbUrl: await ctx.storage.downloadLink(thumbKey(id, f.name), seconds),
    width: f.width,
    height: f.height,
    bytes: f.bytes,
    contentType: f.content_type,
    fileName: f.name,
  };
}

/** Until the customer buys, they get the watermarked picture and nothing that leads to another file. */
async function lockedFile(ctx: Ctx, id: string, f: FileRow, seconds: number) {
  const url = await ctx.storage.downloadLink(previewKey(id, f.name), seconds);
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(f.width, f.height));
  return {
    id: f.name,
    kind: f.kind,
    url,
    thumbUrl: url,
    width: Math.max(1, Math.round(f.width * scale)),
    height: Math.max(1, Math.round(f.height * scale)),
    bytes: f.preview_bytes,
    contentType: "image/jpeg",
    fileName: `${f.name}.jpg`,
  };
}

/**
 * Money belongs to the payment service in the shop, and the cloud cannot call the shop. How a customer pays
 * from home is not decided, so there is no payment provider here and nothing that looks like bank details.
 */
const notAvailable = () => new ApiError(503, "not_available", "buying on this page is not open yet");

export async function startUnlock(ctx: Ctx, code: string): Promise<never> {
  if (statusOf(await findVisit(ctx, code)) !== "locked") throw new ApiError(409, "not_locked", "this visit is not locked");
  throw notAvailable();
}

export async function unlockStatus(ctx: Ctx, code: string): Promise<never> {
  await findVisit(ctx, code);
  throw notAvailable();
}
