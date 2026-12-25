/**
 * What the shop server relies on, checked over real HTTP. The same file runs against the Worker in
 * Cloudflare's runtime (default) and against the fake cloud that the uploader is tested with, so the two
 * cannot drift apart:
 *
 *   CONTRACT_BASE_URL=http://127.0.0.1:24090 CONTRACT_SHOP_KEY=ccs_... npm run test:contract
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { FakeS3 } from "./fake-s3.ts";
import { assertShape, freshDatabase, newCode, PAGE, putAll, uploads, visit, type TestDatabase } from "./helpers.ts";
import { startWorker, type RunningWorker } from "./wrangler.ts";

let base = process.env.CONTRACT_BASE_URL ?? "";
let key = process.env.CONTRACT_SHOP_KEY ?? "";
let db: TestDatabase | undefined;
let s3: FakeS3 | undefined;
let worker: RunningWorker | undefined;

before(async () => {
  if (base) return;
  db = await freshDatabase();
  s3 = new FakeS3();
  s3.pageOrigin = PAGE;
  worker = await startWorker({ databaseUrl: db.url, storage: await s3.listen(), pageOrigin: PAGE });
  base = worker.base;
  key = db.keys.DL01;
});
after(async () => {
  await worker?.stop();
  await s3?.close();
  await db?.drop();
});

async function call(method: string, path: string, body?: unknown, shopKey = key) {
  const res = await fetch(`${base}/ingest/sessions/${path}`, {
    method,
    headers: { authorization: `Shop ${shopKey}`, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: JSON.parse(await res.text()) as any };
}
async function expectError(reply: ReturnType<typeof call>, status: number, code: string) {
  const res = await reply;
  assert.deepEqual([res.status, res.body?.error?.code], [status, code]);
  assertShape("pos.ErrorBody", res.body);
}

test("a visit with everything in it", async () => {
  const code = newCode();
  const created = await call("PUT", code, visit({ digitalIncluded: false }));
  assertShape("media.CloudVisitState", created.body);
  assert.deepEqual([created.status, created.body.status], [201, "processing"]);
  assert.equal((await call("PUT", code, visit({ digitalIncluded: false }))).status, 200);
  await expectError(call("POST", `${code}/ready`), 409, "files_missing");

  const request = uploads("sheet-1.png", "photo-1.jpg", "gif-1.gif", "video-1.mp4");
  const links = await call("POST", `${code}/uploads`, request);
  assert.equal(links.status, 200);
  assertShape("media.UploadLinks", links.body);
  assert.equal(links.body.uploads.length, 13);
  assert.ok(Date.parse(links.body.uploads[0].expiresAt) > Date.now() + 55 * 60_000);
  assert.match(links.body.uploads.at(-1).key, /\/all\.zip$/);
  await putAll(links.body.uploads.slice(0, 6), request);
  await expectError(call("POST", `${code}/ready`), 409, "files_missing");
  const rest = await call("POST", `${code}/uploads`, request);
  assert.equal(rest.body.uploads.length, 7);
  await putAll(rest.body.uploads, request);

  const ready = await call("POST", `${code}/ready`);
  assertShape("media.CloudVisitState", ready.body);
  assert.deepEqual([ready.status, ready.body.status], [200, "locked"]);
  assert.deepEqual((await call("POST", `${code}/ready`)).body, ready.body);
  await expectError(call("POST", `${code}/uploads`, request), 409, "visit_ready");
  const open = await call("POST", `${code}/unlock`);
  assertShape("media.CloudVisitState", open.body);
  assert.equal(open.body.status, "ready");
});

test("calls that are not right", async () => {
  const code = newCode();
  await expectError(call("PUT", code, visit(), "ccs_nope"), 401, "unauthorized_shop");
  await expectError(call("PUT", "short", visit()), 400, "invalid_request");
  await expectError(call("PUT", code, visit({ lang: "ko" })), 400, "invalid_request");
  await expectError(call("POST", `${code}/uploads`, { files: [], zip: { bytes: 1 } }), 400, "invalid_request");
  await expectError(call("POST", `${code}/uploads`, uploads("photo-1.jpg")), 404, "visit_not_found");
  await expectError(call("POST", `${code}/ready`), 404, "visit_not_found");
  await expectError(call("POST", `${code}/unlock`), 404, "visit_not_found");
});

test("what only the real Worker does", { skip: process.env.CONTRACT_BASE_URL ? "runs against a fake" : false }, async () => {
  const code = newCode();
  const api = `${base}/download/download-sessions`;
  assert.equal((await call("PUT", code, visit(), db!.keys.HN01)).status, 201);
  await expectError(call("PUT", code, visit()), 409, "visit_conflict");

  const mine = newCode();
  await call("PUT", mine, visit());
  const request = uploads("photo-1.jpg");
  await putAll((await call("POST", `${mine}/uploads`, request)).body.uploads, request);
  await call("POST", `${mine}/ready`);
  const res = await fetch(`${api}/${mine}`, { headers: { origin: PAGE } });
  assert.equal(res.headers.get("access-control-allow-origin"), PAGE);
  const session = (await res.json()) as any;
  assertShape("download.DownloadSession", session);
  assert.equal((await fetch(session.files[0].url)).status, 200);

  // The daily job, started by hand the way Cloudflare's docs describe.
  await db!.sql("UPDATE media.visits SET expires_at = now() WHERE ready_at IS NOT NULL");
  assert.equal((await fetch(`${base}/cdn-cgi/local/scheduled`)).status, 200);
  assert.deepEqual([...s3!.objects.keys()], []);
  assert.equal(((await (await fetch(`${api}/${mine}`)).json()) as any).status, "expired");

  // The rate limit of the platform, last because it blocks this address for a minute.
  const answers: number[] = [];
  for (let i = 0; i < 40 && answers.at(-1) !== 429; i++) answers.push((await fetch(`${api}/${newCode()}`)).status);
  assert.equal(answers.at(-1), 429, answers.join());

  // wrangler dev prints a line per request; wrangler.jsonc turns the same thing off on Cloudflare.
  const own = worker!.log().split("\n").filter((line) => !/ (GET|PUT|POST) \//.test(line)).join("\n");
  assert.ok(own.includes("cleaned expired visits") && !own.includes(mine));
});
