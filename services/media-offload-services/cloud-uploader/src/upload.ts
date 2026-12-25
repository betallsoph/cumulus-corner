import { CloudAway, type Cloud, type CloudFile, type CloudVisitState } from "./cloud.ts";
import type { Ctx } from "./context.ts";
import { typeOf } from "./files.ts";
import type { Pictures } from "./pictures.ts";
import { filesOf, type VisitRow, type Visits } from "./visits.ts";
import { zipOf } from "./zip.ts";

/** Enough to tell visits apart in the log. The whole code would open the customer's photos. */
const short = (visit: VisitRow) => visit.code.slice(0, 4);

export class Uploader {
  readonly #ctx: Ctx;
  readonly #visits: Visits;
  readonly #cloud: Cloud;
  readonly #pictures: Pictures;

  constructor(ctx: Ctx, visits: Visits, cloud: Cloud, pictures: Pictures) {
    this.#ctx = ctx;
    this.#visits = visits;
    this.#cloud = cloud;
    this.#pictures = pictures;
  }

  /**
   * Tells the cloud about new visits and about copies that were bought since. Runs beside the uploads: a
   * customer scans the print within seconds, while a video may be on its way for minutes.
   */
  async tell(signal: AbortSignal): Promise<boolean> {
    const { rows } = await this.#ctx.pool.query<VisitRow>(
      `SELECT * FROM media.visits WHERE told_digital IS DISTINCT FROM digital_included
          AND (retry_at IS NULL OR retry_at <= now()) ORDER BY created_at LIMIT 20`,
    );
    for (const visit of rows) {
      await this.#attempt(visit, async () => {
        if (visit.told_digital === null) await this.#announce(visit, signal);
        else await this.#told(visit, await this.#cloud.unlock(visit.code, signal));
      });
    }
    return rows.length > 0;
  }

  /** Brings one visit to the cloud. A broken upload goes on later with what is still missing. */
  async upload(signal: AbortSignal): Promise<boolean> {
    const { pool, disk, quiet, log } = this.#ctx;
    const { rows } = await pool.query<VisitRow>(
      `SELECT * FROM media.visits WHERE completed_at IS NOT NULL AND uploaded_at IS NULL
          AND (retry_at IS NULL OR retry_at <= now()) ORDER BY tries, completed_at LIMIT 1`,
    );
    const visit = rows[0];
    if (!visit) return false;
    this.#visits.uploading = visit.id;
    try {
      await this.#attempt(visit, async () => {
        // The answer to the last "ready" may have been lost on the way, so ask first where the visit stands.
        let state = await this.#announce(visit, signal);
        if (state.status === "processing") {
          const { files, zipBytes } = await this.#prepare(visit, signal);
          for (const link of await this.#cloud.uploads(visit.code, files, zipBytes, signal)) {
            await quiet.wait(signal);
            const { file, bytes } = this.#source(visit, link.key, files, zipBytes);
            if ((await disk.size(file)) !== bytes) throw new Error("a file is gone from the disk or has changed");
            await this.#cloud.send(link, file, bytes, signal);
          }
          state = await this.#cloud.ready(visit.code, signal);
        }
        await pool.query(
          "UPDATE media.visits SET uploaded_at = now(), expires_at = $2, retry_at = NULL WHERE id = $1",
          [visit.id, state.expiresAt],
        );
        await disk.removeZip(visit.id);
        log.info({ visit: short(visit), status: state.status }, "visit is in the cloud");
      });
    } catch (err) {
      if (err instanceof CloudAway) await pool.query("UPDATE media.visits SET tries = tries + 1 WHERE id = $1", [visit.id]);
      throw err;
    } finally {
      this.#visits.uploading = null;
    }
    return true;
  }

  /** Puts a visit aside for an hour when the trouble is its own, so that the others go on. */
  async #attempt(visit: VisitRow, work: () => Promise<void>): Promise<void> {
    const { pool, settings, log } = this.#ctx;
    try {
      await work();
    } catch (err) {
      if (err instanceof CloudAway || (err as Error).name === "AbortError") throw err;
      log.error({ err, visit: short(visit) }, "this visit cannot go to the cloud, somebody has to look at it");
      await pool.query("UPDATE media.visits SET retry_at = now() + make_interval(secs => $2) WHERE id = $1", [
        visit.id, settings.upload.refusedMinutes * 60,
      ]);
    }
  }

  async #announce(visit: VisitRow, signal: AbortSignal): Promise<CloudVisitState> {
    const state = await this.#cloud.putVisit(visit.code, {
      boothNumber: visit.booth_number,
      lang: visit.lang,
      shotAt: visit.shot_at.toISOString(),
      digitalIncluded: visit.digital_included,
    }, signal);
    await this.#told(visit, state);
    return state;
  }

  async #told(visit: VisitRow, state: CloudVisitState): Promise<void> {
    await this.#ctx.pool.query(
      "UPDATE media.visits SET told_digital = $2 OR coalesce(told_digital, false), expires_at = $3 WHERE id = $1",
      [visit.id, visit.digital_included, state.expiresAt],
    );
  }

  /** Makes what the cloud needs beside the originals. Whatever is on disk already from the last try is kept. */
  async #prepare(visit: VisitRow, signal: AbortSignal): Promise<{ files: CloudFile[]; zipBytes: number }> {
    const { pool, disk } = this.#ctx;
    const files: CloudFile[] = [];
    for (const f of await filesOf(pool, visit.id)) {
      signal.throwIfAborted();
      const { kind, contentType } = typeOf(f.name)!;
      const original = disk.original(visit.id, f.name);
      if ((await disk.size(original)) !== f.bytes) throw new Error("a file is gone from the disk or has changed");
      const [thumb, preview] = [disk.thumb(visit.id, f.name), disk.preview(visit.id, f.name)];
      const there = f.thumb_bytes !== null && (await disk.size(thumb)) === f.thumb_bytes && (await disk.size(preview)) === f.preview_bytes;
      if (!there) {
        const made = await this.#pictures.make(original, kind);
        f.width = made.width;
        f.height = made.height;
        f.thumb_bytes = await disk.save([made.thumb], thumb);
        f.preview_bytes = await disk.save([made.preview], preview);
        await pool.query(
          "UPDATE media.files SET width = $3, height = $4, thumb_bytes = $5, preview_bytes = $6 WHERE visit_id = $1 AND name = $2",
          [visit.id, f.name, f.width, f.height, f.thumb_bytes, f.preview_bytes],
        );
      }
      files.push({
        name: f.name, kind, contentType, width: f.width!, height: f.height!, bytes: f.bytes,
        thumb: { bytes: f.thumb_bytes! }, preview: { bytes: f.preview_bytes! },
      });
    }
    let zipBytes = visit.zip_bytes;
    if (zipBytes === null || (await disk.size(disk.zip(visit.id))) !== zipBytes) {
      signal.throwIfAborted();
      const entries = files.map((f) => ({ name: f.name, file: disk.original(visit.id, f.name), bytes: f.bytes }));
      zipBytes = await disk.save(zipOf(entries, visit.shot_at), disk.zip(visit.id));
      await pool.query("UPDATE media.visits SET zip_bytes = $2 WHERE id = $1", [visit.id, zipBytes]);
    }
    return { files, zipBytes };
  }

  /** The file on disk that belongs under a name in storage: ".../original/photo-1.jpg", ".../all.zip". */
  #source(visit: VisitRow, key: string, files: CloudFile[], zipBytes: number): { file: string; bytes: number } {
    const { disk } = this.#ctx;
    const [folder, last] = key.split("/").slice(-2);
    if (last === "all.zip") return { file: disk.zip(visit.id), bytes: zipBytes };
    for (const f of files) {
      if (folder === "original" && last === f.name) return { file: disk.original(visit.id, f.name), bytes: f.bytes };
      if (last !== `${f.name}.jpg`) continue;
      if (folder === "thumb") return { file: disk.thumb(visit.id, f.name), bytes: f.thumb.bytes };
      if (folder === "preview") return { file: disk.preview(visit.id, f.name), bytes: f.preview.bytes };
    }
    throw new Error("the cloud asked for a file this visit does not have");
  }
}
