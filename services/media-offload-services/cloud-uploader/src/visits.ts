/** What the booth calls: shared-contracts/api/media.md, section 2. */
import { randomBytes } from "node:crypto";
import type { Readable } from "node:stream";
import type { Ctx } from "./context.ts";
import { withTx, type Queryable } from "./db.ts";
import { ApiError, invalidRequest, tooLarge, visitNotFound } from "./errors.ts";
import { byKindAndNumber, MAX_FILE_BYTES, MAX_FILES, MAX_VISIT_BYTES, START_BYTES, typeOf, type FileType } from "./files.ts";

export interface VisitInfo {
  sessionId: string | null;
  packageId: string;
  digitalIncluded: boolean;
  lang: "vi" | "en";
  shotAt: string;
}
export interface VisitFile {
  name: string;
  bytes: number;
}
export type State = "receiving" | "waiting_to_upload" | "uploading" | "uploaded" | "failed";
export interface VisitState {
  code: string;
  state: State;
  files: VisitFile[];
}

export interface VisitRow {
  id: string;
  code: string;
  booth_number: number;
  digital_included: boolean;
  lang: "vi" | "en";
  shot_at: Date;
  completed_at: Date | null;
  zip_bytes: number | null;
  told_digital: boolean | null;
  uploaded_at: Date | null;
  retry_at: Date | null;
}

const COLUMNS = `id, code, booth_number, digital_included, lang, shot_at, completed_at, zip_bytes, told_digital,
  uploaded_at, retry_at`;

export class Visits {
  readonly #ctx: Ctx;
  /** The visit whose files are on their way to the cloud right now. */
  uploading: string | null = null;

  constructor(ctx: Ctx) {
    this.#ctx = ctx;
  }

  async put(booth: number, code: string, info: VisitInfo): Promise<{ created: boolean; state: VisitState }> {
    const { pool, settings } = this.#ctx;
    // A copy once bought stays bought, also when an older message arrives late. After "complete" only that can change.
    const { rows } = await pool.query<VisitRow & { created: boolean }>(
      `INSERT INTO media.visits AS v
         (id, shop_code, code, booth_number, session_id, package_id, digital_included, lang, shot_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
       ON CONFLICT (code) DO UPDATE SET
         digital_included = v.digital_included OR excluded.digital_included,
         session_id = CASE WHEN v.completed_at IS NULL THEN excluded.session_id ELSE v.session_id END,
         package_id = CASE WHEN v.completed_at IS NULL THEN excluded.package_id ELSE v.package_id END,
         lang = CASE WHEN v.completed_at IS NULL THEN excluded.lang ELSE v.lang END,
         shot_at = CASE WHEN v.completed_at IS NULL THEN excluded.shot_at ELSE v.shot_at END
       WHERE v.booth_number = excluded.booth_number
       RETURNING ${COLUMNS}, (v.xmax = 0) AS created`, // xmax is 0 only on a row that was just inserted
      [
        randomBytes(12).toString("hex"), settings.shop.code, code, booth, info.sessionId, info.packageId,
        info.digitalIncluded, info.lang, info.shotAt,
      ],
    );
    if (!rows[0]) throw new ApiError(409, "visit_conflict", "another booth uses this code");
    return { created: rows[0].created, state: await this.#state(pool, rows[0]) };
  }

  async get(booth: number, code: string): Promise<VisitState> {
    return this.#state(this.#ctx.pool, await this.#find(this.#ctx.pool, booth, code));
  }

  async putFile(
    booth: number, code: string, name: string, contentType: string, length: number | null, body: Readable,
  ): Promise<{ created: boolean; state: VisitState }> {
    const { disk, pool, quiet } = this.#ctx;
    const type = typeOf(name);
    if (!type) throw invalidRequest("the file name is wrong");
    if (contentType.split(";")[0]!.trim().toLowerCase() !== type.contentType) {
      throw invalidRequest(`Content-Type of ${name} must be ${type.contentType}`);
    }
    if (length === null || length < 1) throw invalidRequest("Content-Length is required");
    if (length > MAX_FILE_BYTES) throw tooLarge("a file may have at most 200 MB");
    receiving(await this.#find(pool, booth, code));

    return quiet.during(async () => {
      const parked = await disk.park(checked(body, name, type, length));
      try {
        return await withTx(pool, async (tx) => {
          // Held until the file is in its place, so "complete" cannot slip in between.
          const visit = receiving(await this.#find(tx, booth, code, "FOR UPDATE"));
          const others = (await filesOf(tx, visit.id)).filter((f) => f.name !== name);
          if (others.length >= MAX_FILES) throw tooLarge(`a visit may have at most ${MAX_FILES} files`);
          if (others.reduce((sum, f) => sum + f.bytes, length) > MAX_VISIT_BYTES) throw tooLarge("a visit may have at most 2 GB");
          await disk.place(parked, disk.original(visit.id, name));
          const { rows } = await tx.query<{ created: boolean }>(
            `INSERT INTO media.files AS f (visit_id, name, bytes) VALUES ($1, $2, $3)
             ON CONFLICT (visit_id, name) DO UPDATE SET bytes = excluded.bytes RETURNING (f.xmax = 0) AS created`,
            [visit.id, name, length],
          );
          return { created: rows[0]!.created, state: await this.#state(tx, visit) };
        });
      } finally {
        await disk.discard(parked);
      }
    });
  }

  async complete(booth: number, code: string, files: VisitFile[]): Promise<VisitState> {
    const { disk, pool } = this.#ctx;
    const listed = new Map(files.map((f) => [f.name, f.bytes]));
    if (listed.size !== files.length) throw invalidRequest("a file is listed twice");
    return withTx(pool, async (tx) => {
      const visit = await this.#find(tx, booth, code, "FOR UPDATE");
      const saved = await filesOf(tx, visit.id);
      if (visit.completed_at) {
        const same = saved.length === listed.size && saved.every((f) => listed.get(f.name) === f.bytes);
        if (!same) throw new ApiError(409, "visit_complete", "this visit was completed with another list");
        return this.#state(tx, visit);
      }
      const bytes = new Map(saved.map((f) => [f.name, f.bytes]));
      const missing: string[] = [];
      for (const [name, size] of listed) {
        const there = bytes.get(name) === size && (await disk.size(disk.original(visit.id, name))) === size;
        if (!there) missing.push(name);
      }
      if (missing.length > 0) throw new ApiError(409, "files_missing", `not here or of another size: ${missing.join(", ")}`);
      await tx.query("DELETE FROM media.files WHERE visit_id = $1 AND name <> ALL ($2)", [visit.id, [...listed.keys()]]);
      const { rows } = await tx.query<VisitRow>(
        `UPDATE media.visits SET completed_at = now() WHERE id = $1 RETURNING ${COLUMNS}`, [visit.id],
      );
      return this.#state(tx, rows[0]!);
    });
  }

  async #find(db: Queryable, booth: number, code: string, lock = ""): Promise<VisitRow> {
    const { rows } = await db.query<VisitRow>(
      `SELECT ${COLUMNS} FROM media.visits WHERE code = $1 AND booth_number = $2 ${lock}`, [code, booth],
    );
    if (!rows[0]) throw visitNotFound();
    return rows[0];
  }

  async #state(db: Queryable, visit: VisitRow): Promise<VisitState> {
    const state: State = !visit.completed_at ? "receiving"
      : visit.uploaded_at ? "uploaded"
      : this.uploading === visit.id ? "uploading"
      : visit.retry_at ? "failed"
      : "waiting_to_upload";
    const files = (await filesOf(db, visit.id)).map(({ name, bytes }) => ({ name, bytes }));
    return { code: visit.code, state, files };
  }
}

export interface FileRow extends VisitFile {
  width: number | null;
  height: number | null;
  thumb_bytes: number | null;
  preview_bytes: number | null;
}

export async function filesOf(db: Queryable, visitId: string): Promise<FileRow[]> {
  const { rows } = await db.query<FileRow>(
    "SELECT name, bytes, width, height, thumb_bytes, preview_bytes FROM media.files WHERE visit_id = $1", [visitId],
  );
  return rows.sort((a, b) => byKindAndNumber(a.name, b.name));
}

function receiving(visit: VisitRow): VisitRow {
  if (visit.completed_at) throw new ApiError(409, "visit_complete", "this visit takes no more files");
  return visit;
}

/**
 * Passes the body on while looking at its first bytes and its length. A file of the wrong type is still
 * read to its end without being kept: hanging up in the middle would hide the answer from the booth.
 */
async function* checked(body: Readable, name: string, type: FileType, length: number): AsyncGenerator<Buffer> {
  let start: Buffer | null = Buffer.alloc(0);
  let fits = true;
  let got = 0;
  for await (const chunk of body as AsyncIterable<Buffer>) {
    got += chunk.length;
    if (!start) {
      if (fits) yield chunk;
      continue;
    }
    start = Buffer.concat([start, chunk]);
    if (start.length < Math.min(START_BYTES, length)) continue;
    fits = type.fits(start);
    if (fits) yield start;
    start = null;
  }
  if (!fits) throw invalidRequest(`${name} is not really ${type.contentType}`);
  if (got !== length) throw invalidRequest("the body is shorter than Content-Length");
}
