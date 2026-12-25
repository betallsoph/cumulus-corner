import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, renameSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { backup, readVersion } from "./backup.ts";
import { JOBS, jobState, plistFile, renderPlist, SERVICES, startJobs, stopJobs, writePlist, type Job } from "./launchd.ts";
import { isFolder, readJson, readText, run, Stop, writeFile, writeJson, type Places } from "./places.ts";
import { makeCluster, makeDatabase, Postgres } from "./postgres.ts";
import type { Shop } from "./restore.ts";
import { boothDevice, ENV_FILES, linkFile, makeLink, makeSecrets, STAFF_PAGE } from "./secrets.ts";
import { findTools, loadShopSettings, renderConfig, type Booth, type ShopSettings, type Tools } from "./settings.ts";

/** Old releases that stay beside the current and the previous one. */
const KEEP_RELEASES = 1;
const HEALTHY_WITHIN = Number(process.env.CUMULUS_HEALTHY_SECONDS ?? 90);

const say = (text: string) => console.log(text);

/** Jobs without the backup: PostgreSQL has to keep running while a restore works on it. */
const PROGRAMS = JOBS.filter((job) => job !== "postgres" && job !== "backup");
export const theShop = (places: Places): Shop => ({
  stop: () => stopJobs(PROGRAMS),
  start: () => startJobs(places, PROGRAMS),
  healthy: () => healthy(places, readVersion(places.current)!),
});

interface Health {
  version: string;
  services: Record<string, string>;
}

export async function health(): Promise<Health | null> {
  try {
    const answer = await fetch("http://127.0.0.1:8080/healthz", { signal: AbortSignal.timeout(5000) });
    return answer.ok ? ((await answer.json()) as Health) : null;
  } catch {
    return null;
  }
}

/** Waits until the gateway of this version answers and says that all three services behind it are up. */
async function healthy(places: Places, version: string): Promise<void> {
  let last: Health | null = null;
  for (let i = 0; i < HEALTHY_WITHIN; i++) {
    last = await health();
    if (last?.version === version && Object.values(last.services).every((state) => state === "up")) return;
    await sleep(1000);
  }
  const down = SERVICES.filter((job) => jobState(job).pid === null || (job !== "postgres" && job !== "gateway" && last?.services[job] !== "up"));
  const tails = down.map((job) => `--- ${job}\n${tail(path.join(places.logs, `${job}.log`), 8)}`);
  throw new Error([`Sau ${HEALTHY_WITHIN} giây vẫn chưa chạy đủ: ${down.join(", ") || "gateway"}`, ...tails].join("\n"));
}

const tail = (file: string, lines: number) => (readText(file) ?? "").trimEnd().split("\n").slice(-lines).join("\n");

/** What the link points at, as a folder in `releases`, or null. */
export function currentVersion(places: Places): string | null {
  return lstatSync(places.current, { throwIfNoEntry: false })?.isSymbolicLink() ? path.basename(readlinkSync(places.current)) : null;
}

/** One step for the whole switch: the link is never missing, whatever happens in between. */
function pointTo(places: Places, version: string): void {
  const next = `${places.current}.next`;
  rmSync(next, { force: true });
  symlinkSync(path.join("releases", version), next);
  renameSync(next, places.current);
}

interface Setup {
  config: Map<string, string>;
  plists: Map<Job, string>;
}

const sameFiles = (files: Map<string, string>, dir: string) => [...files].every(([name, text]) => readText(path.join(dir, name)) === text);

/**
 * Makes the release this script belongs to the one that runs. The same command installs the first time, updates, goes
 * back (when it is run from the older release) and takes over changes in shop.json. When the shop does not come up
 * afterwards, everything is put back as it was.
 */
export async function install(places: Places, source: string): Promise<void> {
  const version = readVersion(source);
  if (!version || !isFolder(path.join(source, "services"))) throw new Stop("Chạy lệnh này trong thư mục bản cài đã giải nén, không phải trong mã nguồn.");
  const tools = findTools();
  checkQuarantine(source);
  places.prepare();
  if (!existsSync(places.settings)) {
    cpSync(path.join(source, "shop-mac", "shop.example.json"), places.settings);
    say(`Đã tạo ${places.settings}. Coi lại tên tiệm, máy in, tài khoản ngân hàng trong đó, sửa xong chạy lại ./shop install`);
  }
  const s = loadShopSettings(places);
  makeSecrets(places);
  const release = bringIn(places, source, version);
  const gateway = path.join(release, "bin", "cumulus-gateway");
  const booth = boothDevice(places, s, gateway);
  if (!existsSync(linkFile(places, STAFF_PAGE))) say(`Link mở bảng nhân viên nằm trong tệp ${makeLink(places, s, gateway, "staff-pc", STAFF_PAGE)}`);
  if (!existsSync(places.backupRunner)) cpSync(path.join(release, "bin", "cumulus-backup"), places.backupRunner);
  if (!tools.ffmpeg) say(`Chưa có ffmpeg nên video chưa có hình xem trước. Cài sau cũng được: brew install ffmpeg`);

  const hasApp = isFolder(path.join(release, "CumulusCorner.app"));
  const next: Setup = {
    // The keys are copied too. When a new key stops a service, the shop goes back to the keys that worked.
    config: new Map([...renderConfig(places, s, tools, booth, release), ...ENV_FILES.map((name): [string, string] => [name, readText(places.secret(name)) ?? ""])]),
    plists: new Map(JOBS.filter((job) => job !== "app" || hasApp).map((job) => [job, renderPlist(places, release, job)])),
  };
  const before = currentVersion(places);
  const configDir = path.join(release, "config");
  const unchanged = before === version && sameFiles(next.config, configDir)
    && JOBS.every((job) => readText(plistFile(places, job)) === (next.plists.get(job) ?? null))
    && [...next.plists.keys()].every((job) => jobState(job).loaded);
  if (unchanged && (await isHealthy(version))) {
    if (hasApp) await giveBoothSettings(places, s, booth);
    pointShortcut(places);
    say(`Bản ${version} đang chạy, không có gì phải đổi.`);
    return;
  }

  if (before && before !== version) await backupFirst(places, s, tools);
  const old = remember(places);
  say(before === null ? `Đang cài bản ${version}...` : before === version ? "Đang áp dụng thay đổi..." : `Đang đổi từ bản ${before} sang bản ${version}...`);
  try {
    await stopJobs();
    writeConfig(configDir, next.config);
    // Written before the switch: after a power cut in the middle of it, going back still knows where to.
    if (before !== null && before !== version) writeJson(places.state("versions.json"), { previous: before });
    pointTo(places, version);
    writePlists(places, next.plists);
    makeCluster(places, tools);
    await startJobs(places, ["postgres"]);
    const pg = Postgres.of(places, s, tools);
    for (let i = 0; !pg.isUp(); i++) {
      if (i > 60) throw new Error(`PostgreSQL không chạy được:\n${tail(path.join(places.logs, "postgres.log"), 8)}`);
      await sleep(500);
    }
    makeDatabase(pg, places);
    await startJobs(places);
    await healthy(places, version);
  } catch (err) {
    await putBack(places, old, configDir);
    const state = old.version ? `Tiệm vẫn chạy bản cũ ${old.version}.` : "Chưa có bản nào chạy. Sửa lỗi rồi chạy lại ./shop install";
    throw new Stop(`Không cài được: ${(err as Error).message}\n\n${state}`);
  }
  if (hasApp) await giveBoothSettings(places, s, booth);
  else say("Bản cài này không có app buồng.");
  pointShortcut(places);
  removeOldReleases(places);
  say(`Xong. Tiệm đang chạy bản ${version}. Coi tình trạng: ${path.join(places.base, "shop")} check`);
}

async function isHealthy(version: string): Promise<boolean> {
  const now = await health();
  return now?.version === version && Object.values(now.services).every((state) => state === "up");
}

/** Copies the release beside the others. Under another name first, so half a copy never counts as a release. */
function bringIn(places: Places, source: string, version: string): string {
  const target = places.release(version);
  if (existsSync(target)) return target;
  const part = `${target}.part`;
  rmSync(part, { recursive: true, force: true });
  cpSync(source, part, { recursive: true, verbatimSymlinks: true, preserveTimestamps: true });
  renameSync(part, target);
  return target;
}

/** macOS refuses to start programs that came through a browser or AirDrop without Apple's stamp. */
function checkQuarantine(source: string): void {
  if (process.platform !== "darwin") return;
  if (run("xattr", ["-p", "com.apple.quarantine", path.join(source, "bin", "cumulus-gateway")]).code === 0) {
    throw new Stop(`macOS đánh dấu bản cài này là tải từ mạng nên sẽ không cho chạy. Nếu đúng là bản của tiệm mình, chạy: xattr -dr com.apple.quarantine "${source}"`);
  }
}

async function backupFirst(places: Places, s: ShopSettings, tools: Tools): Promise<void> {
  const pg = Postgres.of(places, s, tools);
  if (!pg.isUp()) throw new Stop("Database chưa chạy nên chưa sao lưu được trước khi đổi bản. Chạy ./shop check để coi vì sao.");
  say("Sao lưu trước khi đổi bản...");
  const good = await backup(places, s, pg, { byHand: false });
  say(`Đã sao lưu vào ${good.folder}`);
}

interface Old {
  version: string | null;
  previous: string | null;
  config: Map<string, string>;
  plists: Map<Job, string | null>;
}

function remember(places: Places): Old {
  const version = currentVersion(places);
  const dir = path.join(places.current, "config");
  const names = version && isFolder(dir) ? readdirSync(dir) : [];
  return {
    version,
    previous: previousVersion(places),
    config: new Map(names.map((name) => [name, readText(path.join(dir, name))!])),
    plists: new Map(JOBS.map((job) => [job, readText(plistFile(places, job))])),
  };
}

function writeConfig(dir: string, files: Map<string, string>): void {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const [name, text] of files) writeFile(path.join(dir, name), text);
}

function writePlists(places: Places, plists: Map<Job, string | null>): void {
  for (const job of JOBS) {
    const text = plists.get(job) ?? null;
    if (text === null) rmSync(plistFile(places, job), { force: true });
    else if (readText(plistFile(places, job)) !== text) writePlist(places, job, text);
  }
}

async function putBack(places: Places, old: Old, configDir: string): Promise<void> {
  say("Có lỗi, đang trả lại như cũ...");
  await stopJobs();
  if (old.version === null) {
    rmSync(places.current, { force: true });
    writePlists(places, new Map());
    return;
  }
  pointTo(places, old.version);
  writeJson(places.state("versions.json"), { previous: old.previous });
  if (path.basename(path.dirname(configDir)) === old.version) writeConfig(configDir, old.config);
  writePlists(places, old.plists);
  await startJobs(places);
  await healthy(places, old.version).catch((err: Error) => say(err.message));
}

/** ~/cumulus-shop/shop always starts the script of the release that runs. */
function pointShortcut(places: Places): void {
  const link = path.join(places.base, "shop");
  if (lstatSync(link, { throwIfNoEntry: false })) return;
  symlinkSync(path.join("current", "shop-mac", "shop"), link);
}

export const releases = (places: Places) =>
  readdirSync(places.releases).filter((name) => !name.endsWith(".part") && readVersion(places.release(name)) !== null).sort();

export const previousVersion = (places: Places) => {
  const name = readJson<{ previous: string | null }>(places.state("versions.json"))?.previous ?? null;
  return name && existsSync(places.release(name)) ? name : null;
};

function removeOldReleases(places: Places): void {
  const stay = new Set([currentVersion(places), previousVersion(places)]);
  const others = releases(places).filter((name) => !stay.has(name));
  for (const name of others.slice(0, Math.max(0, others.length - KEEP_RELEASES))) rmSync(places.release(name), { recursive: true, force: true });
  // Going back writes the settings anew, so old bank keys need not lie around in old releases.
  for (const name of releases(places)) {
    if (name !== currentVersion(places)) rmSync(path.join(places.release(name), "config"), { recursive: true, force: true });
  }
}

/** Runs the installer of an older release, which writes the settings the way that release wants them. */
export function rollback(places: Places, which?: string): number {
  const version = which ?? previousVersion(places);
  if (!version) throw new Stop("Chưa có bản cũ nào để quay về.");
  if (!releases(places).includes(version)) throw new Stop(`Không có bản "${version}". Các bản đang giữ: ${releases(places).join(", ")}`);
  const done = spawnSync(path.join(places.release(version), "shop-mac", "shop"), ["install"], { stdio: "inherit" });
  return done.status ?? 1;
}

/** The booth app reads its settings from its own folder, which macOS makes when the app starts for the first time. */
export async function giveBoothSettings(places: Places, s: ShopSettings, booth: Booth): Promise<void> {
  for (let i = 0; !existsSync(places.boothApp); i++) {
    if (i > 60) {
      say("App buồng chưa mở lần nào nên chưa có chỗ để cài đặt. Đợi app mở rồi chạy lại ./shop install");
      return;
    }
    await sleep(500);
  }
  const text = `${JSON.stringify({
    format: 1, gateway: "http://127.0.0.1:8080", deviceKey: booth.deviceKey, booth: s.booth.number,
    ...(s.booth.downloadPage ? { downloadPage: s.booth.downloadPage } : {}),
  }, null, 2)}\n`;
  if (readText(places.boothSettings) === text) return;
  writeFile(places.boothSettings, text);
  await stopJobs(["app"]);
  await startJobs(places, ["app"]);
}
