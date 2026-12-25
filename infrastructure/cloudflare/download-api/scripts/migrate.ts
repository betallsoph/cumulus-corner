/** Applies migrations/NNNN_name.sql in order: DATABASE_URL=postgres://... npm run migrate */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import pg from "pg";

const LOCK = 7_140_014;

/** A file that already ran must never change. */
export async function migrate(databaseUrl: string): Promise<string[]> {
  const dir = path.resolve(import.meta.dirname, "../migrations");
  const files = readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort();
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  const applied: string[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK]);
    // The list lives in our schema: a table in "public" would be open to browsers on Supabase.
    await client.query("CREATE SCHEMA IF NOT EXISTS media");
    await client.query(
      "CREATE TABLE IF NOT EXISTS media.schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const { rows } = await client.query<{ name: string; checksum: string }>("SELECT name, checksum FROM media.schema_migrations");
    const done = new Map(rows.map((r) => [r.name, r.checksum]));
    for (const name of files) {
      const sql = readFileSync(path.join(dir, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (done.get(name) === checksum) continue;
      if (done.has(name)) throw new Error(`migration ${name} changed after it was applied; add a new file instead`);
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO media.schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
      await client.query("COMMIT");
      applied.push(name);
    }
    return applied;
  } finally {
    // Closing the connection also gives back the lock and drops a half-done change.
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const applied = await migrate(url);
  console.log(applied.length ? `applied: ${applied.join(", ")}` : "nothing to do");
}
