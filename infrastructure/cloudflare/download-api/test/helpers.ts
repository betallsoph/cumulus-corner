import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { TestContext } from "node:test";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import pg from "pg";
import { migrate } from "../scripts/migrate.ts";
import { newShopKey } from "../scripts/shop-key.ts";
import { handle, type AppCtx } from "../src/app.ts";
import { Db } from "../src/db.ts";
import { s3Storage } from "../src/storage.ts";
import { FAKE_KEYS, FakeS3 } from "./fake-s3.ts";

const ADMIN_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/postgres";
export const PAGE = "http://127.0.0.1:24001";

const contracts = path.resolve(import.meta.dirname, "../../../../shared-contracts");
export const readContract = (file: string) => readFileSync(path.join(contracts, file), "utf8");
export const ajv = new Ajv2020({ strict: false, allErrors: true });
(addFormatsModule as unknown as (a: Ajv2020) => void)(ajv);
for (const name of ["common", "package", "pos", "download", "media"]) {
  ajv.addSchema(JSON.parse(readContract(`schemas/${name}.schema.json`)));
}

/** Fails when `data` is not exactly what shared-contracts promises. `type` looks like "media.VisitState". */
export function assertShape(type: string, data: unknown): void {
  const [file, name] = type.split(".");
  const check = ajv.getSchema(`${file}.schema.json#/$defs/${name}`);
  if (!check) throw new Error(`no schema ${type}`);
  if (!check(data)) throw new Error(`${type}: ${ajv.errorsText(check.errors)}\n${JSON.stringify(data, null, 2)}`);
}

async function admin<T extends pg.QueryResultRow>(url: string, sql: string, values: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("SET ROLE NONE");
    return (await client.query<T>(sql, values)).rows;
  } finally {
    await client.end();
  }
}

export interface TestDatabase {
  url: string;
  /** Keys of the shops DL01 and HN01. */
  keys: { DL01: string; HN01: string };
  sql: <T extends pg.QueryResultRow>(text: string, values?: unknown[]) => Promise<T[]>;
  /** Runs on the server's own database, to make and drop others. */
  admin: (sql: string) => Promise<unknown>;
  drop: () => Promise<void>;
}

/** A scratch database in which every new connection has only the rights the Worker gets. */
export async function freshDatabase(): Promise<TestDatabase> {
  const name = `download_cloud_test_${randomBytes(6).toString("hex")}`;
  await admin(ADMIN_URL, `CREATE DATABASE ${name}`);
  const address = new URL(ADMIN_URL);
  address.pathname = `/${name}`;
  const url = address.toString();
  await migrate(url);
  const keys = { DL01: await newShopKey(url, "DL01"), HN01: await newShopKey(url, "HN01") };
  await admin(ADMIN_URL, `ALTER DATABASE ${name} SET role TO media_api`);
  return {
    url,
    keys,
    sql: (text, values) => admin(url, text, values),
    admin: (sql) => admin(ADMIN_URL, sql),
    drop: async () => void (await admin(ADMIN_URL, `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)),
  };
}

export interface Reply {
  status: number;
  headers: Headers;
  // Tests read many shapes; assertShape checks them where it matters.
  body: any;
}
export interface World {
  db: TestDatabase;
  s3: FakeS3;
  ctx: AppCtx;
  /** Rate limit counts, by caller. */
  counts: Map<string, number>;
  shop(method: string, path: string, body?: unknown, key?: string): Promise<Reply>;
  page(method: string, path: string, headers?: Record<string, string>): Promise<Reply>;
}

export async function startWorld(t: TestContext): Promise<World> {
  const db = await freshDatabase();
  const s3 = new FakeS3();
  s3.pageOrigin = PAGE;
  const endpoint = await s3.listen();
  const counts = new Map<string, number>();
  const ctx: AppCtx = {
    db: new Db(db.url),
    storage: s3Storage({ endpoint, ...FAKE_KEYS }),
    pageOrigin: PAGE,
    settings: { keepDays: 30, linkHours: 24 },
    // Counts the way Cloudflare describes it: a call passes while the count before it is under the limit.
    limiter: {
      async limit({ key, delta = 1 }) {
        const count = counts.get(key) ?? 0;
        if (count >= 120) return { success: false };
        counts.set(key, count + delta);
        return { success: true };
      },
    },
  };
  t.after(async () => {
    await ctx.db.close();
    await s3.close();
    await db.drop();
  });
  const call = async (method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<Reply> => {
    const res = await handle(
      new Request(`http://worker.test${path}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
      ctx,
    );
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
  };
  return {
    db, s3, ctx, counts,
    shop: (method, path, body, key = db.keys.DL01) =>
      call(method, `/ingest/sessions/${path}`, { authorization: `Shop ${key}`, "cf-connecting-ip": "203.0.113.5" }, body),
    page: (method, path, headers = {}) =>
      call(method, `/download/download-sessions/${path}`, { origin: PAGE, "cf-connecting-ip": "198.51.100.7", ...headers }),
  };
}

export const newCode = () => randomBytes(16).toString("base64url");
export const visit = (over: Record<string, unknown> = {}) => ({
  boothNumber: 1, lang: "vi", shotAt: "2026-12-25T18:30:00+07:00", digitalIncluded: true, ...over,
});

const type = (contentType: string, kind: string) => ({ contentType, kind });
const TYPES: Record<string, { contentType: string; kind: string }> = {
  sheet: type("image/png", "print"),
  photo: type("image/jpeg", "photo"),
  gif: type("image/gif", "gif"),
  video: type("video/mp4", "video"),
};
/** What the shop announces for these files. Sizes are small and differ, so a mix-up shows. */
export const uploads = (...names: string[]) => ({
  files: names.map((name, i) => ({
    name, ...TYPES[name.split("-")[0]!]!, width: 3000, height: 2000, bytes: 100 + i, thumb: { bytes: 10 + i }, preview: { bytes: 50 + i },
  })),
  zip: { bytes: 999 },
});

/** Does what the shop does with the links: sends each object of the promised size. */
export async function putAll(links: { key: string; url: string; headers: Record<string, string> }[], request: ReturnType<typeof uploads>) {
  for (const link of links) {
    const [, , folder, file] = link.key.split("/");
    const f = request.files.find((x) => file === x.name || file === `${x.name}.jpg`);
    const bytes = folder === "all.zip" ? request.zip.bytes : folder === "thumb" ? f!.thumb.bytes : folder === "preview" ? f!.preview.bytes : f!.bytes;
    const res = await fetch(link.url, { method: "PUT", headers: link.headers, body: Buffer.alloc(bytes, folder) });
    if (!res.ok) throw new Error(`upload of ${link.key}: ${res.status} ${await res.text()}`);
  }
}

/** A visit with all files uploaded and opened. */
export async function openVisit(w: World, over: Record<string, unknown> = {}, names = ["sheet-1.png", "photo-1.jpg", "gif-1.gif", "video-1.mp4"]) {
  const code = newCode();
  await w.shop("PUT", code, visit(over));
  const request = uploads(...names);
  await putAll((await w.shop("POST", `${code}/uploads`, request)).body.uploads, request);
  const ready = await w.shop("POST", `${code}/ready`);
  if (ready.status !== 200) throw new Error(`not ready: ${JSON.stringify(ready.body)}`);
  return code;
}
