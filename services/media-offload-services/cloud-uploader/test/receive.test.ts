import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { cleanOnce } from "../src/clean.ts";
import { BOOTH_1, BOOTH_2, breakOff, gatewayHeaders, info, listOf, media, newCode, shoot, startWorld, type Reply } from "./helpers.ts";
import { assertShape } from "./shapes.ts";

const errorOf = (r: Reply) => {
  assertShape("pos.ErrorBody", r.body);
  return [r.status, r.body.error.code];
};
const jpeg = (size: number) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size - 4, "x")]);

test("a booth hands over a visit", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = newCode();
  assert.deepEqual(errorOf(await w.call("GET", code)), [404, "visit_not_found"]);
  const created = await w.call("PUT", code, info());
  assertShape("media.VisitState", created.body);
  assert.deepEqual([created.status, created.body], [201, { code, state: "receiving", files: [] }]);
  assert.equal((await w.call("PUT", code, info())).status, 200);

  const [first, second] = [jpeg(1000), jpeg(2000)];
  assert.equal((await w.file(code, "photo-10.jpg", first)).status, 201);
  assert.equal((await w.file(code, "photo-2.jpg", first)).status, 201);
  const replaced = await w.file(code, "photo-2.jpg", second);
  assert.equal(replaced.status, 200);
  assert.deepEqual(replaced.body.files, [{ name: "photo-2.jpg", bytes: 2000 }, { name: "photo-10.jpg", bytes: 1000 }]);

  assert.deepEqual(errorOf(await w.call("POST", `${code}/complete`, listOf({ "photo-2.jpg": first }))), [409, "files_missing"]);
  assert.deepEqual(errorOf(await w.call("POST", `${code}/complete`, listOf({ "photo-3.jpg": first }))), [409, "files_missing"]);
  const list = listOf({ "photo-2.jpg": second });
  const done = await w.call("POST", `${code}/complete`, list);
  assertShape("media.VisitState", done.body);
  assert.deepEqual(done.body, { code, state: "waiting_to_upload", files: list.files }, "a file that is not in the list is left out");
  assert.deepEqual((await w.call("POST", `${code}/complete`, list)).body, done.body);
  assert.deepEqual(errorOf(await w.call("POST", `${code}/complete`, listOf({ "photo-2.jpg": first }))), [409, "visit_complete"]);
  assert.deepEqual(errorOf(await w.file(code, "photo-3.jpg", first)), [409, "visit_complete"]);

  const [visit] = await w.sql<{ id: string }>("SELECT id FROM media.visits");
  assert.deepEqual(readFileSync(path.join(w.dir, "visits", visit!.id, "original", "photo-2.jpg")), second);
  assert.deepEqual(readdirSync(path.join(w.dir, "tmp")), []);
});

test("files that are not what they say are refused", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = newCode();
  await w.call("PUT", code, info());
  const ok = jpeg(500);
  for (const [name, body, over] of [
    ["photo-1.jpg", Buffer.from("<html>not a photo at all</html>"), {}],
    ["photo-1.jpg", Buffer.from("tiny"), {}],
    ["photo-1.jpg", ok, { "content-type": "image/png" }],
    ["sheet-1.png", ok, {}],
    ["video-1.mp4", ok, {}],
    ["gif-1.gif", Buffer.from("GIF88a and more text"), {}],
    ["photo-0.jpg", ok, {}],
    ["photo-1.heic", ok, { "content-type": "image/heic" }],
    ["..%2F..%2Fphoto-1.jpg", ok, {}],
    ["photo-1.jpg", Buffer.alloc(0), {}],
  ] as [string, Buffer, Record<string, string>][]) {
    assert.deepEqual(errorOf(await w.file(code, name, body, over)), [400, "invalid_request"], `${name} ${body.length}`);
  }
  // A large wrong file is read to its end, so the booth gets the answer and not a broken line.
  assert.deepEqual(errorOf(await w.file(code, "photo-1.jpg", Buffer.alloc(20_000_000, "z"))), [400, "invalid_request"]);
  assert.deepEqual((await w.call("GET", code)).body.files, []);
  assert.deepEqual(readdirSync(path.join(w.dir, "tmp")), []);
  assert.deepEqual(readdirSync(path.join(w.dir, "visits")), []);
});

test("too much is refused before it is read", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = newCode();
  await w.call("PUT", code, info());
  const { request } = await import("node:http");
  const status = await new Promise((done, fail) => {
    const req = request(`${w.base}/booth/sessions/${code}/files/video-1.mp4`, {
      method: "PUT", headers: { ...gatewayHeaders(BOOTH_1), "content-type": "video/mp4", "content-length": 200 * 1024 * 1024 + 1 },
    });
    req.on("response", (res) => (done(res.statusCode), req.destroy())).on("error", fail).flushHeaders();
  });
  assert.equal(status, 413);

  const [visit] = await w.sql<{ id: string }>("SELECT id FROM media.visits");
  await w.sql("INSERT INTO media.files (visit_id, name, bytes) SELECT $1, 'photo-' || n || '.jpg', 5 FROM generate_series(1, 60) n", [visit!.id]);
  assert.deepEqual(errorOf(await w.file(code, "sheet-1.png", await media.sheet())), [413, "request_too_large"]);
  assert.equal((await w.file(code, "photo-7.jpg", jpeg(100))).status, 200, "replacing one is fine");
  await w.sql("DELETE FROM media.files WHERE name <> 'photo-1.jpg'");
  await w.sql("UPDATE media.files SET bytes = 2::bigint * 1024 * 1024 * 1024 - 50");
  assert.deepEqual(errorOf(await w.file(code, "photo-2.jpg", jpeg(100))), [413, "request_too_large"]);
});

test("a booth that hangs up in the middle leaves nothing behind", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = newCode();
  await w.call("PUT", code, info());
  await breakOff(w, code, "photo-1.jpg", jpeg(5_000_000));
  await w.until("the half file is gone", () => readdirSync(path.join(w.dir, "tmp")).length === 0);
  assert.deepEqual((await w.call("GET", code)).body.files, []);
  assert.equal((await w.file(code, "photo-1.jpg", jpeg(5_000_000))).status, 201);
  assert.ok(!w.log.join().includes('"level":50'), "not an error of ours");
});

test("only booths with a number get in, and only to their own visits", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = newCode();
  await w.call("PUT", code, info());
  assert.deepEqual(errorOf(await w.call("PUT", code, info(), BOOTH_2)), [409, "visit_conflict"]);
  assert.deepEqual(errorOf(await w.call("GET", code, undefined, BOOTH_2)), [404, "visit_not_found"]);
  assert.deepEqual(errorOf(await w.call("PUT", newCode(), info(), "stranger")), [403, "unknown_booth"]);
  assert.deepEqual(errorOf(await w.call("PUT", newCode(), info(), "constructor")), [403, "unknown_booth"]);
  assert.deepEqual(errorOf(await w.call("PUT", "short", info())), [400, "invalid_request"]);
  assert.deepEqual(errorOf(await w.call("PUT", newCode(), info({ lang: "ko" }))), [400, "invalid_request"]);
  const raw = async (headers: Record<string, string>) => {
    const res = await fetch(`${w.base}/booth/sessions/${code}`, { headers });
    return errorOf({ status: res.status, body: await res.json() });
  };
  assert.deepEqual(await raw({}), [401, "unauthorized_device"]);
  assert.deepEqual(await raw({ ...gatewayHeaders(BOOTH_1), "x-shop-id": "HN01" }), [401, "unauthorized_device"]);
  assert.deepEqual(await raw({ ...gatewayHeaders(BOOTH_1), "x-device-kind": "pos-ipad" }), [403, "forbidden_route"]);
});

test("a digital copy once bought is never taken back", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = await shoot(w, { digitalIncluded: false }, { "photo-1.jpg": jpeg(100) });
  await w.call("PUT", code, info({ digitalIncluded: true, lang: "en" }));
  await w.call("PUT", code, info({ digitalIncluded: false, packageId: "other" }));
  const [row] = await w.sql("SELECT digital_included, lang, package_id FROM media.visits");
  assert.deepEqual(row, { digital_included: true, lang: "vi", package_id: "cap-doi" }, "the rest is fixed after complete");
});

test("everything is still there after a restart, without a cloud nothing is lost", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const code = await shoot(w, {}, { "photo-1.jpg": jpeg(100) });
  writeFileSync(path.join(w.dir, "tmp", "left-over"), "x");
  await w.stop();
  await w.start();
  assert.deepEqual(readdirSync(path.join(w.dir, "tmp")), []);
  assert.equal(await w.state(code), "waiting_to_upload");
  const health = (await (await fetch(`${w.base}/healthz`)).json()) as any;
  assert.deepEqual(health, { ok: true, waiting: 1 });
  assert.match(w.log.join(), /database structure updated/);
});

test("old files leave the shop's disk, but never before they are in the cloud", async (t) => {
  const w = await startWorld(t, {}, { cloud: false });
  const files = { "photo-1.jpg": jpeg(100) };
  const [waiting, old, recent, ended] = [await shoot(w, {}, files), await shoot(w, {}, files), await shoot(w, {}, files), await shoot(w, {}, files)];
  const unfinished = newCode();
  await w.call("PUT", unfinished, info());
  await w.file(unfinished, "photo-1.jpg", jpeg(100));
  await w.sql("UPDATE media.visits SET created_at = now() - interval '100 days', completed_at = completed_at - interval '100 days'");
  const uploaded = (code: string, days: number, left: number) => w.sql(
    "UPDATE media.visits SET uploaded_at = now() - make_interval(days => $2), expires_at = now() + make_interval(days => $3) WHERE code = $1",
    [code, days, left],
  );
  await uploaded(old, 15, 15);
  await uploaded(recent, 13, 17);
  await uploaded(ended, 31, -1);
  const ids = new Map((await w.sql<{ code: string; id: string }>("SELECT code, id FROM media.visits")).map((r) => [r.code, r.id]));
  const onDisk = (code: string) => existsSync(path.join(w.dir, "visits", ids.get(code)!));

  await cleanOnce(w.app.ctx);
  assert.deepEqual([waiting, old, recent, ended, unfinished].map(onDisk), [true, false, true, false, false]);
  assert.equal(await w.state(old), "uploaded", "a copy can still be bought later");
  assert.deepEqual([(await w.call("GET", ended)).status, (await w.call("GET", unfinished)).status], [404, 404]);
  await cleanOnce(w.app.ctx);
  assert.ok(statSync(path.join(w.dir, "visits", ids.get(waiting)!)).isDirectory());
});
