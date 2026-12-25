import assert from "node:assert/strict";
import { test } from "node:test";
import { callerOf } from "../src/app.ts";
import { cleanExpired } from "../src/visits.ts";
import { assertShape, newCode, openVisit, PAGE, startWorld, visit } from "./helpers.ts";

const errorOf = (r: { status: number; body: any }) => [r.status, r.body?.error?.code];
const load = async (url: string) => {
  const res = await fetch(url);
  return { status: res.status, text: await res.text(), headers: res.headers };
};

test("processing says nothing but the times", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  await w.shop("PUT", code, visit({ lang: "en", boothNumber: 2 }));
  const { status, body, headers } = await w.page("GET", code);
  assert.equal(status, 200);
  assertShape("download.DownloadSession", body);
  assert.deepEqual([body.status, body.lang, body.boothNumber, body.files, body.zip], ["processing", "en", 2, [], null]);
  assert.equal(body.shotAt, "2026-12-25T11:30:00.000Z");
  assert.equal(headers.get("cache-control"), "no-store");
});

test("an open visit hands out working links to the originals and the archive", async (t) => {
  const w = await startWorld(t);
  const { body } = await w.page("GET", await openVisit(w));
  assertShape("download.DownloadSession", body);
  assert.deepEqual(body.files.map((f: any) => [f.id, f.kind, f.contentType]), [
    ["sheet-1.png", "print", "image/png"], ["photo-1.jpg", "photo", "image/jpeg"],
    ["gif-1.gif", "gif", "image/gif"], ["video-1.mp4", "video", "video/mp4"],
  ]);
  const video = body.files[3];
  assert.deepEqual([(await load(video.url)).text.slice(0, 8), (await load(video.thumbUrl)).text.slice(0, 5)], ["original", "thumb"]);
  const zip = await load(body.zip.url);
  assert.equal(zip.text.length, body.zip.bytes);
  assert.equal(zip.headers.get("content-disposition"), 'attachment; filename="cumulus-corner-2026-12-25.zip"');
  assert.equal((await load(video.url.replace("video-1.mp4", "photo-1.jpg"))).status, 403, "a link opens one object only");
});

test("a locked visit never leads to an original, a thumbnail or the archive", async (t) => {
  const w = await startWorld(t);
  const code = await openVisit(w, { digitalIncluded: false });
  const { body } = await w.page("GET", code);
  assertShape("download.DownloadSession", body);
  assert.deepEqual([body.status, body.zip, body.unlock, body.files.length], ["locked", null, null, 4]);
  for (const f of body.files) {
    assert.equal(f.url, f.thumbUrl);
    assert.equal(f.contentType, "image/jpeg");
    assert.deepEqual([f.width, f.height], [1280, 853]);
    assert.equal((await load(f.url)).text.slice(0, 7), "preview");
  }
  assert.doesNotMatch(JSON.stringify(body), /original|thumb\/|all\.zip/);

  await w.shop("POST", `${code}/unlock`);
  const open = (await w.page("GET", code)).body;
  assert.deepEqual([open.status, open.files.length, open.zip.bytes], ["ready", 4, 999]);
});

test("buying on the page is not open", async (t) => {
  const w = await startWorld(t);
  const locked = await openVisit(w, { digitalIncluded: false }, ["photo-1.jpg"]);
  assert.deepEqual(errorOf(await w.page("POST", `${locked}/unlock`)), [503, "not_available"]);
  assert.deepEqual(errorOf(await w.page("GET", `${locked}/unlock/pay-1`)), [503, "not_available"]);
  const open = await openVisit(w, {}, ["photo-1.jpg"]);
  assert.deepEqual(errorOf(await w.page("POST", `${open}/unlock`)), [409, "not_locked"]);
  assert.deepEqual(errorOf(await w.page("POST", `${newCode()}/unlock`)), [404, "visit_not_found"]);
  assert.deepEqual(errorOf(await w.page("GET", `${newCode()}/unlock/pay-1`)), [404, "visit_not_found"]);
});

test("links end with the visit, and the daily job takes the files away", async (t) => {
  const w = await startWorld(t);
  const code = await openVisit(w);
  const kept = await openVisit(w);
  const unfinished = newCode();
  await w.shop("PUT", unfinished, visit());

  await w.db.sql("UPDATE media.visits SET expires_at = now() + interval '10 minutes' WHERE ready_at IS NOT NULL");
  const lives = Number(new URL((await w.page("GET", code)).body.files[0].url).searchParams.get("X-Amz-Expires"));
  assert.ok(lives > 500 && lives <= 600, `${lives}`);

  const id = (await w.db.sql<{ id: string }>("SELECT id FROM media.visits ORDER BY created_at LIMIT 1"))[0]!.id;
  await w.db.sql("UPDATE media.visits SET expires_at = now() - interval '1 second' WHERE id = $1", [id]);
  const expired = (await w.page("GET", code)).body;
  assertShape("download.DownloadSession", expired);
  assert.deepEqual([expired.status, expired.files, expired.zip], ["expired", [], null], "even before the job ran");
  assert.equal((await w.shop("PUT", code, visit())).body.status, "expired", "the shop cannot bring it back");

  assert.equal(w.s3.objects.size, 26);
  w.s3.offline = true;
  assert.deepEqual(await cleanExpired(w.ctx), { cleaned: 0, failed: 1 });
  w.s3.offline = false;
  assert.deepEqual(await cleanExpired(w.ctx), { cleaned: 1, failed: 0 });
  assert.deepEqual(await cleanExpired(w.ctx), { cleaned: 0, failed: 0 });
  assert.equal(w.s3.objects.size, 13);
  assert.ok([...w.s3.objects.keys()].every((k) => !k.includes(id)));
  assert.equal((await w.page("GET", code)).body.status, "expired");
  assert.equal((await w.page("GET", kept)).body.status, "ready");
  assert.equal((await w.page("GET", unfinished)).body.status, "processing");
});

test("guessing stops after a handful of tries, opening photos does not", async (t) => {
  const w = await startWorld(t);
  const code = await openVisit(w, {}, ["photo-1.jpg"]);
  const from = (ip: string) => ({ "cf-connecting-ip": ip });
  const wrong = [];
  for (let i = 0; i < 8; i++) wrong.push((await w.page("GET", i % 2 ? newCode() : "short", from("192.0.2.1"))).status);
  assert.deepEqual(wrong, [404, 404, 404, 404, 404, 404, 429, 429]);
  const blocked = await w.page("GET", code, from("192.0.2.1"));
  assert.deepEqual([...errorOf(blocked), blocked.headers.get("retry-after")], [429, "rate_limited", "60"]);
  for (let i = 0; i < 100; i++) assert.equal((await w.page("GET", code, from("192.0.2.2"))).status, 200);

  for (let i = 0; i < 6; i++) await w.shop("PUT", code, visit(), `ccs_${"A".repeat(43)}`);
  assert.deepEqual(errorOf(await w.shop("PUT", code, visit())), [429, "rate_limited"], "wrong shop keys count the same way");
});

test("addresses of one home count as one caller", () => {
  assert.equal(callerOf("192.0.2.1"), "192.0.2.1");
  assert.equal(callerOf("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2");
  assert.equal(callerOf("2001:0db8:1:2::9"), "2001:db8:1:2");
  assert.equal(callerOf("2001:db8::9"), "2001:db8:0:0");
});

test("only the page may call from a browser, and only its own routes", async (t) => {
  const w = await startWorld(t);
  const code = await openVisit(w, {}, ["photo-1.jpg"]);
  const allow = async (method: string, headers = {}) => (await w.page(method, code, headers)).headers.get("access-control-allow-origin");
  assert.equal(await allow("GET"), PAGE);
  assert.equal(await allow("OPTIONS"), PAGE);
  assert.equal(await allow("GET", { origin: "https://evil.example" }), null);
  assert.equal((await w.page("GET", newCode())).headers.get("access-control-allow-origin"), PAGE, "the page must be able to read errors");
  assert.equal((await w.shop("PUT", code, visit())).headers.get("access-control-allow-origin"), null);
  assert.deepEqual(errorOf(await w.page("DELETE", code)), [404, "route_not_found"]);
  assert.deepEqual(errorOf(await w.page("GET", `${code}/other`)), [404, "route_not_found"]);
});

test("a broken storage or database gives one plain error and logs no code", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  await w.shop("PUT", code, visit());
  const lines: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) => void lines.push(JSON.stringify(args)));
  await w.db.sql("ALTER TABLE media.visits RENAME COLUMN zip_bytes TO zipped");
  const res = await w.page("GET", code);
  assert.deepEqual(errorOf(res), [500, "internal"]);
  assert.doesNotMatch(JSON.stringify(res.body), /zip/);
  assert.equal(lines.length, 1);
  assert.ok(!lines.join().includes(code));
});
