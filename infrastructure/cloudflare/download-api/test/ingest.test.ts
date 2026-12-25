import assert from "node:assert/strict";
import { test } from "node:test";
import { assertShape, newCode, openVisit, putAll, startWorld, uploads, visit } from "./helpers.ts";

const errorOf = (r: { status: number; body: any }) => [r.status, r.body?.error?.code];

test("a visit goes from announced to open", async (t) => {
  const w = await startWorld(t);
  w.s3.pageSize = 3; // lists come in several parts
  const code = newCode();
  const first = await w.shop("PUT", code, visit());
  assert.equal(first.status, 201);
  assertShape("media.CloudVisitState", first.body);
  assert.equal(first.body.status, "processing");
  assert.equal((await w.shop("PUT", code, visit())).status, 200);

  const request = uploads("sheet-1.png", "photo-1.jpg", "video-1.mp4", "gif-1.gif");
  assertShape("media.UploadRequest", request);
  const links = await w.shop("POST", `${code}/uploads`, request);
  assertShape("media.UploadLinks", links.body);
  const names = links.body.uploads.map((u: any) => u.key.split("/").slice(2).join("/"));
  assert.equal(names.length, 13);
  assert.deepEqual(names.slice(-5), ["original/sheet-1.png", "original/photo-1.jpg", "original/gif-1.gif", "original/video-1.mp4", "all.zip"]);
  assert.ok(!JSON.stringify(links.body).includes(code), "the code is not in the names of the objects");

  assert.deepEqual(errorOf(await w.shop("POST", `${code}/ready`)), [409, "files_missing"]);
  await putAll(links.body.uploads.slice(0, 5), request);
  const rest = await w.shop("POST", `${code}/uploads`, request);
  assert.equal(rest.body.uploads.length, 8, "only what is missing gets a link");
  await putAll(rest.body.uploads, request);
  assert.deepEqual((await w.shop("POST", `${code}/uploads`, request)).body, { uploads: [] });

  const ready = await w.shop("POST", `${code}/ready`);
  assert.deepEqual([ready.status, ready.body.status], [200, "ready"]);
  const days = (Date.parse(ready.body.expiresAt) - Date.now()) / 86_400_000;
  assert.ok(days > 29.9 && days <= 30);
  assert.deepEqual((await w.shop("POST", `${code}/ready`)).body, ready.body, "a second call changes nothing");
  assert.deepEqual((await w.shop("PUT", code, visit())).body, ready.body);
  assert.deepEqual(errorOf(await w.shop("POST", `${code}/uploads`, request)), [409, "visit_ready"]);
});

test("an object of the wrong size does not count", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  await w.shop("PUT", code, visit());
  const request = uploads("photo-1.jpg");
  const { uploads: links } = (await w.shop("POST", `${code}/uploads`, request)).body;
  await putAll(links, request);
  w.s3.objects.get(links[2].key)!.body = Buffer.alloc(1);
  assert.deepEqual(errorOf(await w.shop("POST", `${code}/ready`)), [409, "files_missing"]);
  const again = (await w.shop("POST", `${code}/uploads`, request)).body.uploads;
  assert.deepEqual(again.map((u: any) => u.key), [links[2].key]);
});

test("a link takes one object with its own type, and nothing else", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  await w.shop("PUT", code, visit());
  const [link] = (await w.shop("POST", `${code}/uploads`, uploads("photo-1.jpg"))).body.uploads;
  const put = async (url: string, headers: Record<string, string>) => (await fetch(url, { method: "PUT", headers, body: "x" })).status;
  assert.equal(await put(link.url, { "content-type": "text/html" }), 403);
  assert.equal(await put(link.url.replace("/thumb/", "/original/"), link.headers), 403);
  assert.equal(await put(link.url, link.headers), 200);
});

test("only a known shop gets in, and only to its own visits", async (t) => {
  const w = await startWorld(t);
  const code = await openVisit(w);
  for (const key of ["", "nonsense", `ccs_${"A".repeat(43)}`]) {
    assert.deepEqual(errorOf(await w.shop("PUT", newCode(), visit(), key)), [401, "unauthorized_shop"]);
  }
  const other = w.db.keys.HN01;
  assert.deepEqual(errorOf(await w.shop("PUT", code, visit(), other)), [409, "visit_conflict"]);
  for (const call of ["uploads", "ready", "unlock"]) {
    const body = call === "uploads" ? uploads("photo-1.jpg") : undefined;
    assert.deepEqual(errorOf(await w.shop("POST", `${code}/${call}`, body, other)), [404, "visit_not_found"], call);
  }
  await w.db.sql("UPDATE media.shops SET revoked_at = now() WHERE code = 'DL01'");
  assert.equal((await w.shop("PUT", code, visit())).status, 401, "a revoked key stops working");
});

test("bought once stays bought", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  await w.shop("PUT", code, visit({ digitalIncluded: false }));
  assert.equal((await w.shop("POST", `${code}/unlock`)).body.status, "processing", "may come before the files");
  await w.shop("PUT", code, visit({ digitalIncluded: false }));
  const request = uploads("photo-1.jpg");
  await putAll((await w.shop("POST", `${code}/uploads`, request)).body.uploads, request);
  assert.equal((await w.shop("POST", `${code}/ready`)).body.status, "ready");

  const locked = await openVisit(w, { digitalIncluded: false });
  const unlocked = await w.shop("POST", `${locked}/unlock`);
  assertShape("media.CloudVisitState", unlocked.body);
  assert.equal(unlocked.body.status, "ready");
  assert.equal((await w.shop("POST", `${locked}/unlock`)).body.status, "ready");
});

test("a shop that was offline for longer than the keep time can still finish", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  await w.shop("PUT", code, visit());
  await w.db.sql("UPDATE media.visits SET expires_at = now() - interval '1 day', files_deleted_at = now()");
  assert.equal((await w.shop("PUT", code, visit())).body.status, "processing");
  assert.deepEqual(await w.db.sql("SELECT files_deleted_at FROM media.visits"), [{ files_deleted_at: null }]);
});

test("the tables are shut for everybody but the Worker", async (t) => {
  const w = await startWorld(t);
  await openVisit(w);
  const tables = await w.db.sql<{ relname: string; relrowsecurity: boolean }>(
    "SELECT relname, relrowsecurity FROM pg_class WHERE relnamespace = 'media'::regnamespace AND relkind = 'r'",
  );
  assert.deepEqual(tables.map((x) => x.relname).sort(), ["files", "schema_migrations", "shops", "visits"]);
  assert.ok(tables.every((x) => x.relrowsecurity));
  // PUBLIC holds the rights every role has, those of Supabase for browsers included.
  const open = await w.db.sql(
    `SELECT 1 FROM pg_class c, aclexplode(c.relacl) a WHERE c.relnamespace = 'media'::regnamespace AND a.grantee = 0
     UNION ALL SELECT 1 FROM pg_namespace n, aclexplode(n.nspacl) a WHERE n.nspname = 'media' AND a.grantee = 0`,
  );
  assert.deepEqual(open, []);
  // What the Worker itself may not do.
  await assert.rejects(w.ctx.db.rows("UPDATE media.shops SET revoked_at = now()"), /permission denied/);
  await assert.rejects(w.ctx.db.rows("DELETE FROM media.visits"), /permission denied/);
});

test("the database holds no code and no key", async (t) => {
  const w = await startWorld(t);
  const code = await openVisit(w);
  const rows = await w.db.sql(
    "SELECT row_to_json(v)::text AS row FROM media.visits v UNION ALL SELECT row_to_json(s)::text FROM media.shops s UNION ALL SELECT row_to_json(f)::text FROM media.files f",
  );
  const all = JSON.stringify(rows) + [...w.s3.objects.keys()].join();
  assert.ok(!all.includes(code));
  assert.ok(!all.includes(w.db.keys.DL01.slice(4)));
});
