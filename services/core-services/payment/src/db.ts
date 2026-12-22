import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

// Money is bigint in the database and always far below 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
// Keep DATE columns as "YYYY-MM-DD" text instead of a Date in the server's own time zone.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export type Pool = pg.Pool;
export type Queryable = Pick<pg.ClientBase, "query">;

export function createPool(url: string): Pool {
  return new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5_000 });
}

/** One write: either all of it happens or nothing changes. */
export interface Tx extends Queryable {
  /** Runs only once the write is saved. Used to tell the pages about it. */
  afterCommit(job: () => void): void;
}

export async function withTx<T>(pool: Pool, work: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  const jobs: (() => void)[] = [];
  let broken: Error | undefined;
  try {
    await client.query("BEGIN");
    const tx: Tx = { query: client.query.bind(client) as Tx["query"], afterCommit: (job) => jobs.push(job) };
    const result = await work(tx);
    await client.query("COMMIT");
    for (const job of jobs) job();
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch((e: Error) => {
      broken = e;
    });
    throw err;
  } finally {
    client.release(broken);
  }
}

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../migrations");
const MIGRATION_LOCK = 7_140_001;

/** Applies migrations/NNNN_name.sql in order. A file that already ran must never change. */
export async function migrate(pool: Pool, dir = migrationsDir): Promise<string[]> {
  const files = readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK]);
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const done = new Map(
      (await client.query<{ name: string; checksum: string }>("SELECT name, checksum FROM schema_migrations")).rows.map(
        (r) => [r.name, r.checksum],
      ),
    );
    for (const name of files) {
      const sql = readFileSync(path.join(dir, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const before = done.get(name);
      if (before === checksum) continue;
      if (before) throw new Error(`migration ${name} changed after it was applied; add a new file instead`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
      applied.push(name);
    }
    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK]).catch(() => {});
    client.release();
  }
}

/** Next number of a named counter. Rolls back with the write that asked for it. */
export async function nextNumber(tx: Queryable, shopCode: string, name: string, day = "1970-01-01"): Promise<number> {
  const { rows } = await tx.query<{ value: number }>(
    `INSERT INTO counters (shop_code, name, day, value) VALUES ($1, $2, $3, 1)
     ON CONFLICT (shop_code, name, day) DO UPDATE SET value = counters.value + 1
     RETURNING value`,
    [shopCode, name, day],
  );
  return rows[0]!.value;
}
