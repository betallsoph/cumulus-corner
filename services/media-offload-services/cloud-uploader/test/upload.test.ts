import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import sharp from "sharp";
import type { FakeCloud } from "./fake-cloud.ts";
import { info, media, newCode, shoot, startWorld, type World } from "./helpers.ts";

/** Storage names without the part that is different every time. */
const names = (cloud: FakeCloud, code: string) =>
  cloud.uploads.filter((k) => k.includes(cloud.visits.get(code)!.id)).map((k) => k.split("/").slice(2).join("/"));
const uploaded = (w: World, code: string) => w.until("the visit is uploaded", async () => (await w.state(code)) === "uploaded");
const object = (cloud: FakeCloud, code: string, name: string) => cloud.objects.get(`visits/${cloud.visits.get(code)!.id}/${name}`)!;

test("a visit reaches the cloud: pictures first, large files last, one at a time", async (t) => {
  const w = await startWorld(t);
  const files = {
    "video-1.mp4": media.video(), "photo-2.jpg": await media.sideways(), "photo-1.jpg": await media.photo(),
    "sheet-1.png": await media.sheet(), "gif-1.gif": await media.gif(),
  };
  let open = 0;
  let most = 0;
  w.cloud.onUpload = async () => {
    most = Math.max(most, ++open);
    await new Promise((done) => setTimeout(done, 5));
    open--;
  };
  const code = await shoot(w, {}, files);
  await uploaded(w, code);
  assert.equal(most, 1);
  const order = names(w.cloud, code);
  assert.equal(order.length, 16);
  assert.deepEqual(order.slice(10), [
    "original/sheet-1.png", "original/photo-1.jpg", "original/photo-2.jpg", "original/gif-1.gif", "original/video-1.mp4", "all.zip",
  ]);
  const visit = w.cloud.visits.get(code)!;
  assert.deepEqual(visit.info, { boothNumber: 1, lang: "vi", shotAt: "2026-12-25T11:30:00.000Z", digitalIncluded: true });
  assert.ok(visit.readyAt);
  const size = (name: string) => visit.request.files.find((f: any) => f.name === name);
  assert.deepEqual([size("photo-2.jpg").width, size("photo-2.jpg").height], [600, 900], "turned upright");
  assert.deepEqual([size("video-1.mp4").width, size("video-1.mp4").height], [640, 360]);

  for (const [name, body] of Object.entries(files)) assert.deepEqual(object(w.cloud, code, `original/${name}`), body, name);
  const thumb = await sharp(object(w.cloud, code, "thumb/photo-1.jpg.jpg")).metadata();
  assert.deepEqual([thumb.format, thumb.width, thumb.height], ["jpeg", 640, 427]);
  const preview = await sharp(object(w.cloud, code, "preview/photo-1.jpg.jpg")).metadata();
  assert.deepEqual([preview.format, preview.width, preview.height], ["jpeg", 1280, 853]);

  const zip = path.join(w.dir, "check.zip");
  writeFileSync(zip, object(w.cloud, code, "all.zip"));
  execFileSync("unzip", ["-tqq", zip]);
  assert.deepEqual(execFileSync("unzip", ["-p", zip, "photo-1.jpg"], { maxBuffer: 1e8 }), files["photo-1.jpg"]);
  const [row] = await w.sql<{ id: string }>("SELECT id FROM media.visits");
  assert.ok(!existsSync(w.app.ctx.disk.zip(row!.id)), "the archive is only a copy and leaves the disk");
});

test("the cloud hears about a visit at once, before the files and beside other uploads", async (t) => {
  const w = await startWorld(t);
  let release = () => {};
  w.cloud.onUpload = () => new Promise<void>((done) => (release = done));
  const busy = await shoot(w);
  await w.until("the first upload hangs", () => w.cloud.uploads.length === 1);
  assert.equal(await w.state(busy), "uploading");
  const code = newCode();
  await w.call("PUT", code, info({ digitalIncluded: false }));
  await w.until("the cloud knows the new visit", () => w.cloud.visits.has(code));
  assert.equal(w.cloud.visits.get(code)!.open, false);
  w.cloud.onUpload = () => {};
  release();
  await uploaded(w, busy);
});

test("a copy bought later opens the visit", async (t) => {
  const w = await startWorld(t);
  const code = await shoot(w, { digitalIncluded: false });
  await uploaded(w, code);
  assert.equal(w.cloud.visits.get(code)!.open, false);
  await w.call("PUT", code, info({ digitalIncluded: true }));
  await w.until("the visit is open", () => w.cloud.visits.get(code)!.open);
  assert.ok(w.cloud.calls.includes(`POST ${code}/unlock`));
});

test("without internet nothing is lost, and the uploader keeps asking less and less", async (t) => {
  const w = await startWorld(t);
  w.cloud.offline = true;
  const [first, second] = [await shoot(w), await shoot(w)];
  await new Promise((done) => setTimeout(done, 1000));
  // While a try is under way that visit says "uploading", so look between two tries.
  await w.until("both visits wait", async () =>
    (await w.state(first)) === "waiting_to_upload" && (await w.state(second)) === "waiting_to_upload");
  assert.equal(w.cloud.uploads.length, 0);
  assert.equal(w.log.filter((l) => l.includes("uploading failed")).length, 1, "one line in the log, not one per try");
  w.cloud.offline = false;
  await uploaded(w, first);
  await uploaded(w, second);
  assert.ok(w.log.some((l) => l.includes("uploading is working again")));
});

test("a line cut in the middle of a file: only that file goes again", async (t) => {
  const w = await startWorld(t);
  w.cloud.onUpload = () => {
    if (w.cloud.uploads.length === 4) w.cloud.cutNextUploadAfter = 1000;
  };
  const code = await shoot(w, {}, { "photo-1.jpg": await media.photo(), "photo-2.jpg": await media.photo() });
  await uploaded(w, code);
  const sent = names(w.cloud, code);
  assert.equal(sent.length, 7);
  assert.equal(new Set(sent).size, 7);
  assert.match(w.log.join(), /an upload broke off/);
});

test("a dead line that gives no error is given up", async (t) => {
  const w = await startWorld(t, { upload: { stallSeconds: 0.3 } });
  w.cloud.hangNextUpload = true;
  const code = await shoot(w);
  await uploaded(w, code);
  assert.match(w.log.join(), /nothing moved for too long/);
});

test("a restart in the middle goes on with what is missing", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  let reached = () => {};
  const third = new Promise<void>((done) => (reached = done));
  w.cloud.onUpload = () => {
    if (w.cloud.uploads.length < 3) return;
    reached();
    return new Promise(() => {});
  };
  const photo = await media.photo();
  await w.call("PUT", code, info());
  for (const name of ["photo-1.jpg", "photo-2.jpg"]) await w.file(code, name, photo);
  await w.call("POST", `${code}/complete`, { files: ["photo-1.jpg", "photo-2.jpg"].map((name) => ({ name, bytes: photo.length })) });
  await third;
  await w.stop();
  assert.equal(w.cloud.visits.get(code)!.readyAt, null);
  w.cloud.onUpload = () => {};
  await w.start();
  await uploaded(w, code);
  assert.deepEqual(names(w.cloud, code).length, 7, "nothing went twice");
});

test("a lost answer to the last call does no harm", async (t) => {
  const w = await startWorld(t);
  w.cloud.loseAnswerTo = "/ready";
  const code = await shoot(w);
  await uploaded(w, code);
  assert.equal(w.cloud.loseAnswerTo, null);
  assert.equal(names(w.cloud, code).length, 4);
});

test("a visit the cloud refuses, or whose file is gone, does not hold up the others", async (t) => {
  const w = await startWorld(t);
  w.cloud.offline = true;
  const [refused, broken, fine] = [await shoot(w), await shoot(w), await shoot(w)];
  w.cloud.refuse.set(refused, [409, "visit_conflict"]);
  const [row] = await w.sql<{ id: string }>("SELECT id FROM media.visits WHERE code = $1", [broken]);
  rmSync(path.join(w.dir, "visits", row!.id, "original", "photo-1.jpg"));
  w.cloud.offline = false;
  await uploaded(w, fine);
  await w.until("both are marked", async () => (await w.state(refused)) === "failed" && (await w.state(broken)) === "failed");

  w.cloud.refuse.clear();
  await w.sql("UPDATE media.visits SET retry_at = now() WHERE code = $1", [refused]);
  await uploaded(w, refused);
});

test("a wrong shop key is the shop's trouble, not the visit's", async (t) => {
  const w = await startWorld(t, {}, { key: `ccs_${"w".repeat(43)}` });
  const code = await shoot(w);
  await w.until("the log says so", () => w.log.some((l) => l.includes("does not accept the shop key")));
  assert.equal(await w.state(code), "waiting_to_upload");
});

test("a file nobody can read still reaches the customer, with a plain card", async (t) => {
  const w = await startWorld(t, { ffmpeg: null });
  const files = {
    "photo-1.jpg": Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500, "x")]),
    "video-1.mp4": media.video(),
  };
  const code = await shoot(w, {}, files);
  await uploaded(w, code);
  assert.deepEqual(object(w.cloud, code, "original/photo-1.jpg"), files["photo-1.jpg"]);
  assert.equal((await sharp(object(w.cloud, code, "preview/video-1.mp4.jpg")).metadata()).width, 1280);
});

test("uploads step back while a booth is sending", async (t) => {
  const w = await startWorld(t, { upload: { quietSeconds: 0.4, maxWaitSeconds: 5 } });
  const started = performance.now();
  const code = await shoot(w);
  await w.until("the first file goes up", () => w.cloud.uploads.length > 0);
  assert.ok(performance.now() - started > 400);
  await uploaded(w, code);
});

test("the log holds no code, no key and no signed address", async (t) => {
  const w = await startWorld(t);
  w.cloud.cutNextUploadAfter = 10;
  const code = await shoot(w);
  await uploaded(w, code);
  const refused = newCode();
  w.cloud.refuse.set(refused, [409, "visit_conflict"]);
  await w.call("PUT", refused, info());
  await w.until("the refusal is logged", () => w.log.some((l) => l.includes("visit_conflict")));
  await w.file(refused, "photo-1.jpg", Buffer.from("not a photo, really"));
  const log = w.log.join("\n");
  for (const secret of [code, refused, "ccs_", "/storage/"]) assert.ok(!log.includes(secret), secret);
  assert.ok(log.includes(code.slice(0, 4)));
});
