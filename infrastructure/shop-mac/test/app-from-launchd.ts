/**
 * The real booth app, started by launchd as on the shop's Mac:
 *   node test/app-from-launchd.ts <folder>/CumulusCorner.app
 * Needs a Mac with somebody logged in. Uses the app's own folder in the home folder, so not for a Mac that runs a shop.
 */
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { giveBoothSettings } from "../src/install.ts";
import { jobState, plistFile, renderPlist, startJobs, stopJobs, writePlist } from "../src/launchd.ts";
import { mustRun, Places } from "../src/places.ts";
import { makeShopSettings } from "../src/settings.ts";

const app = path.resolve(process.argv[2]!);
const places = new Places(path.join(homedir(), "cumulus-app-test"));
const release = places.release("test");
if (existsSync(places.boothSettings)) throw new Error("this Mac has a booth.json, so it may run a shop");

/** On-screen windows of a program, asked from the window server. */
const windows = (pid: number) => Number(mustRun("xcrun", ["swift", path.join(import.meta.dirname, "count-windows.swift"), String(pid)]));
async function running(notThis = 0): Promise<number> {
  for (let i = 0; i < 160; i++) {
    const { pid } = jobState("app");
    if (pid && pid !== notThis) return pid;
    await sleep(250);
  }
  throw new Error(`the app does not run\n${readFileSync(path.join(places.logs, "app.log"), "utf8")}`);
}

try {
  places.prepare();
  mkdirSync(path.join(release, "shop-mac"), { recursive: true });
  cpSync(path.join(import.meta.dirname, "../launchd"), path.join(release, "shop-mac/launchd"), { recursive: true });
  mustRun("ditto", [app, path.join(release, "CumulusCorner.app")]);
  symlinkSync("releases/test", places.current);
  writePlist(places, "app", renderPlist(places, release, "app"));

  await startJobs(places, ["app"]);
  const first = await running();
  await sleep(10_000);
  assert.equal(jobState("app").pid, first, "still the same one");
  assert.equal(windows(first), 2, "the big window and the panel");
  console.log("the app starts from launchd and shows its two windows");

  await giveBoothSettings(places, makeShopSettings({}), { deviceId: "d", deviceKey: "ccd_test" });
  assert.equal(JSON.parse(readFileSync(places.boothSettings, "utf8")).gateway, "http://127.0.0.1:8080");
  const second = await running(first);
  console.log("its settings are in its own folder, and it started again to read them");

  process.kill(second, "SIGKILL");
  const third = await running(second);
  await sleep(5_000);
  assert.equal(windows(third), 2);
  console.log("after a crash it comes back with its windows");
} finally {
  await stopJobs(["app"]);
  rmSync(plistFile(places, "app"), { force: true });
  rmSync(places.boothSettings, { force: true });
  rmSync(places.base, { recursive: true, force: true });
}
