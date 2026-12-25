import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { test } from "node:test";
import { alone, Busy, lastClosing, outerDisk, trimLogs, whyDue, type BackupState, type Good } from "../src/backup.ts";
import { backupLines, oldVisits, openPorts } from "../src/check.ts";
import { put, scratch, scratchShop } from "./helpers.ts";

const at = (text: string) => new Date(`2026-12-${text}:00`);
const good = (madeAt: Date, place: Good["place"] = "outer"): Good => ({ madeAt: madeAt.toISOString(), place, folder: "/x", seconds: 1, problems: [] });
const state = (last: Good | null, failure: BackupState["failure"] = null): BackupState => ({ last, lastOuter: null, failure });

test("closing time that has passed last", () => {
  assert.deepEqual(lastClosing(at("26T21:30"), "21:30"), at("26T21:30"));
  assert.deepEqual(lastClosing(at("26T21:29"), "21:30"), at("25T21:30"));
  assert.deepEqual(lastClosing(new Date("2027-01-01T08:00:00"), "21:30"), at("31T21:30"));
});

test("when a backup is due", () => {
  const ask = (now: string, last: Good | null, more: Partial<Parameters<typeof whyDue>[0]> = {}) =>
    whyDue({ now: at(now), time: "21:30", state: state(last), shiftClosed: null, outerThere: true, ...more });
  assert.equal(ask("26T10:00", null), "first");
  assert.equal(ask("26T21:29", good(at("25T21:31"))), null, "during the day");
  assert.equal(ask("26T21:30", good(at("25T21:31"))), "closing time");
  assert.equal(ask("26T21:32", good(at("26T21:31"))), null, "once is enough");
  assert.equal(ask("27T09:00", good(at("25T21:31"))), "closing time", "the Mac was off at closing time");
  assert.equal(ask("26T20:00", good(at("25T21:31")), { shiftClosed: at("26T19:59") }), "a shift was closed");
  assert.equal(ask("26T20:02", good(at("26T20:00")), { shiftClosed: at("26T19:59") }), null);
  assert.equal(ask("26T10:00", good(at("25T21:31"), "inner")), "the outer disk is back");
  assert.equal(ask("26T10:00", good(at("25T21:31"), "inner"), { outerThere: false }), null);
  const failed = state(good(at("25T21:31")), { at: at("26T21:30").toISOString(), message: "" });
  assert.equal(ask("26T21:39", null, { state: failed }), null, "not again at once after a failure");
  assert.equal(ask("26T21:41", null, { state: failed }), "closing time");
});

test("a folder left where the disk was is not the disk", (t) => {
  const volumes = scratch(t);
  assert.equal(outerDisk("Disk", volumes), null);
  mkdirSync(path.join(volumes, "Disk"));
  assert.equal(outerDisk("Disk", volumes), null);
  if (!existsSync("/dev/shm") || statSync("/dev/shm").dev === statSync(volumes).dev) return;
  const other = mkdtempSync("/dev/shm/shop-mac-");
  t.after(() => rmSync(other, { recursive: true }));
  symlinkSync(other, path.join(volumes, "Other"));
  assert.equal(outerDisk("Other", volumes), path.join(volumes, "Other"));
});

test("only one piece of work at a time, and a dead one leaves no lock", async (t) => {
  const places = scratchShop(t);
  // What a program that was killed leaves behind.
  writeFileSync(path.join(places.run, "busy.sock"), "");
  await alone(places, async () => {
    await assert.rejects(alone(places, async () => {}), Busy);
    await sleep(10);
  });
  assert.equal(await alone(places, async () => 7), 7);
});

test("a large log is put away and emptied in place", (t) => {
  const dir = scratch(t);
  writeFileSync(path.join(dir, "a.log"), "x".repeat(50));
  writeFileSync(path.join(dir, "b.log"), "x");
  const { ino } = statSync(path.join(dir, "a.log"));
  assert.deepEqual(trimLogs(dir, 10), ["a.log"]);
  assert.deepEqual([statSync(path.join(dir, "a.log")).size, statSync(path.join(dir, "a.log")).ino], [0, ino]);
  assert.equal(readFileSync(path.join(dir, "a.log.old"), "utf8").length, 50);
});

test("the state check is loud when the backup is only in this Mac, late, or failing", () => {
  const levels = (s: BackupState, now = "26T22:00", there = true) => backupLines(s, at(now), "21:30", "D", there).map((line) => line.level);
  assert.deepEqual(levels(state(null)), ["bad"]);
  assert.deepEqual(levels(state(good(at("26T21:31")))), ["ok"]);
  assert.deepEqual(levels(state(good(at("26T21:31"), "inner")), "26T22:00", false), ["ok", "bad", "warn"]);
  assert.deepEqual(levels(state(good(at("25T21:31"))), "27T09:00"), ["ok"], "missed last night, comes within a minute");
  assert.deepEqual(levels(state(good(at("24T21:31"))), "27T09:00"), ["bad"]);
  assert.deepEqual(levels(state(good(at("26T21:31")), { at: at("26T21:50").toISOString(), message: "no" })), ["bad", "ok"]);
  assert.deepEqual(levels(state({ ...good(at("26T21:31")), problems: ["photos"] })), ["ok", "bad"]);
});

test("ports that other machines can reach", () => {
  assert.deepEqual(openPorts("p12\nn127.0.0.1:7001\nn[::1]:7002\nn*:8080\np13\nn192.168.1.5:7003\nn[::]:5432\n"), [5432, 7003, 8080]);
});

test("visits of the booth app that should be gone", (t) => {
  const dir = scratch(t);
  put(path.join(dir, "2026-12-26_14-03-22_A1B2/photo-1.jpg"), "", at("26T14:03"));
  put(path.join(dir, "2026-11-20_14-03-22_A1B2/photo-1.jpg"), "", at("26T14:03"));
  put(path.join(dir, "something-else/a"), "", at("26T14:03"));
  assert.equal(oldVisits(dir, 30, at("26T22:00")), 1);
  assert.equal(oldVisits(path.join(dir, "none"), 30, at("26T22:00")), 0);
});
