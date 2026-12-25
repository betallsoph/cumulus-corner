import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { bringBack, copyVisits, removeOld } from "../src/photos.ts";
import { DAY, put, scratch } from "./helpers.ts";

const now = new Date("2026-12-26T22:00:00");
const ago = (days: number) => new Date(now.getTime() - days * DAY);
const options = { days: 30, now };
const list = (dir: string) => (existsSync(dir) ? (readdirSync(dir, { recursive: true }) as string[]).filter((f) => statSync(path.join(dir, f)).isFile()).sort() : []);

test("a visit is copied once, with its time, and changes follow", async (t) => {
  const [from, to] = [scratch(t), scratch(t)];
  put(path.join(from, "v1/photo-1.jpg"), "one", ago(1));
  put(path.join(from, "v1/sheet-1.png"), "sheet", ago(1));
  put(path.join(from, "v1/.sheet.tmp"), "half", ago(1));
  put(path.join(from, ".DS_Store"), "x", ago(1));
  assert.deepEqual(await copyVisits(from, to, options), { visits: 1, files: 2, bytes: 8 });
  assert.deepEqual(list(to), ["v1/photo-1.jpg", "v1/sheet-1.png"]);
  assert.ok(Math.abs(statSync(path.join(to, "v1/photo-1.jpg")).mtimeMs - ago(1).getTime()) < 1000);
  assert.equal((await copyVisits(from, to, options)).files, 0);

  put(path.join(from, "v1/sheet-1.png"), "SHEET", ago(0.5));
  assert.equal((await copyVisits(from, to, options)).files, 1);
  assert.equal(readFileSync(path.join(to, "v1/sheet-1.png"), "utf8"), "SHEET");
});

test("what the booth has sent does not stay in the backup as still to be sent", async (t) => {
  const [from, to] = [scratch(t), scratch(t)];
  put(path.join(from, "v1/photo-1.jpg"), "one", ago(1));
  put(path.join(from, "v1/to-send/print-7.json"), "{}", ago(1));
  await copyVisits(from, to, options);
  mkdirSync(path.join(from, "v1/sent"));
  renameSync(path.join(from, "v1/to-send/print-7.json"), path.join(from, "v1/sent/print-7.json"));
  await copyVisits(from, to, options);
  assert.deepEqual(list(to), ["v1/photo-1.jpg", "v1/sent/print-7.json"]);
});

test("a visit the shop no longer has stays in the backup until its time is over", async (t) => {
  const [from, to] = [scratch(t), scratch(t)];
  put(path.join(from, "new/photo-1.jpg"), "n", ago(29));
  put(path.join(from, "old/photo-1.jpg"), "o", ago(31));
  put(path.join(from, "old/sent/print-1.json"), "{}", ago(2));
  await copyVisits(from, to, options);
  assert.deepEqual(list(to), ["new/photo-1.jpg"], "too old to be copied at all");

  rmSync(from, { recursive: true });
  mkdirSync(from);
  await copyVisits(from, to, options);
  assert.equal(await removeOld(to, 30, now), 0);
  assert.deepEqual(list(to), ["new/photo-1.jpg"], "an empty shop does not empty the backup");
  assert.equal(await removeOld(to, 30, new Date(now.getTime() + 2 * DAY)), 1);
  assert.deepEqual(readdirSync(to), []);
});

test("half a copy of a photo never stays for good", async (t) => {
  const to = scratch(t);
  put(path.join(to, "v1/photo-1.jpg.part"), "ha", ago(1));
  await removeOld(to, 30, now);
  assert.deepEqual(readdirSync(to), []);
});

test("only the part of a visit that is asked for", async (t) => {
  const [from, to] = [scratch(t), scratch(t)];
  put(path.join(from, "v1/original/photo-1.jpg"), "one", ago(1));
  put(path.join(from, "v1/preview/photo-1.jpg.jpg"), "small", ago(1));
  put(path.join(from, "v1/all.zip"), "zip", ago(1));
  mkdirSync(path.join(from, "v2"));
  await copyVisits(from, to, { ...options, inside: "original" });
  assert.deepEqual(list(to), ["v1/original/photo-1.jpg"]);
});

test("one photo that cannot be read does not keep the others out", { skip: process.getuid!() === 0 ? "root can read everything" : false }, async (t) => {
  const [from, to] = [scratch(t), scratch(t)];
  put(path.join(from, "a/photo-1.jpg"), "a", ago(1));
  put(path.join(from, "b/photo-1.jpg"), "b", ago(1));
  chmodSync(path.join(from, "a/photo-1.jpg"), 0);
  await assert.rejects(copyVisits(from, to, options), { code: "EACCES" });
  assert.deepEqual(list(to), ["b/photo-1.jpg"]);
});

test("bringing back: never over a file, never what is over, never what was sent since", async (t) => {
  const [from, to] = [scratch(t), scratch(t)];
  put(path.join(from, "v1/photo-1.jpg"), "backup", ago(1));
  put(path.join(from, "v1/photo-2.jpg"), "two", ago(1));
  put(path.join(from, "v1/to-send/print-7.json"), "{}", ago(1));
  put(path.join(from, "v2/photo-1.jpg"), "x", ago(1));
  put(path.join(from, "v3/photo-1.jpg"), "x", ago(40));
  put(path.join(to, "v1/photo-1.jpg"), "shop", ago(1));
  put(path.join(to, "v1/sent/print-7.json"), "{}", ago(1));
  const done = await bringBack(from, to, { ...options, wanted: (visit) => visit !== "v2" });
  assert.deepEqual(done, { visits: 1, files: 1, bytes: 3 });
  assert.deepEqual(list(to), ["v1/photo-1.jpg", "v1/photo-2.jpg", "v1/sent/print-7.json"]);
  assert.equal(readFileSync(path.join(to, "v1/photo-1.jpg"), "utf8"), "shop");
  writeFileSync(path.join(to, "v1/photo-2.jpg"), "changed");
  assert.equal((await bringBack(from, to, { ...options, wanted: () => false })).files, 0);
});
