import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";

// File sizes are bigint in the database and always far below 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type Pool = pg.Pool;
export type Queryable = Pick<pg.ClientBase, "query">;

export function createPool(url: string): Pool {
  return new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5_000 });
}

/** One write: either all of it happens or nothing changes. */
export async function withTx<T>(pool: Pool, work: (tx: Queryable) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let broken: Error | undefined;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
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

const migrationsDir = path.resolve(import.meta.dirname, "../migrations");
/** Another number than the payment service uses, since both may share a database. */
const MIGRATION_LOCK = 7_140_005;

/** Applies migrations/NNNN_name.sql in order. A file that already ran must never change. */
export async function migrate(pool: Pool): Promise<string[]> {
  const files = readdirSync(migrationsDir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK]);
    await client.query("CREATE SCHEMA IF NOT EXISTS media");
    await client.query(
      "CREATE TABLE IF NOT EXISTS media.schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const { rows } = await client.query<{ name: string; checksum: string }>("SELECT name, checksum FROM media.schema_migrations");
    const done = new Map(rows.map((r) => [r.name, r.checksum]));
    for (const name of files) {
      const sql = readFileSync(path.join(migrationsDir, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (done.get(name) === checksum) continue;
      if (done.has(name)) throw new Error(`migration ${name} changed after it was applied; add a new file instead`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO media.schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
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
