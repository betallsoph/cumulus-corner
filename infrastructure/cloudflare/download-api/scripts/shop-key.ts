/** Gives a shop a new key and forgets the old one: DATABASE_URL=postgres://... npm run shop-key -- DL01 */
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { sha256 } from "../src/secrets.ts";

export async function newShopKey(databaseUrl: string, shop: string): Promise<string> {
  const key = `ccs_${randomBytes(32).toString("base64url")}`;
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO media.shops (code, key_hash) VALUES ($1, $2)
       ON CONFLICT (code) DO UPDATE SET key_hash = excluded.key_hash, revoked_at = NULL`,
      [shop, sha256(key)],
    );
  } finally {
    await client.end();
  }
  return key;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const url = process.env.DATABASE_URL;
  const shop = process.argv[2];
  if (!url || !shop) throw new Error("usage: DATABASE_URL=postgres://... npm run shop-key -- <shop code>");
  // Shown once. Only its hash is stored.
  console.log(await newShopKey(url, shop));
}
