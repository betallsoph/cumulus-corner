import { createHash } from "node:crypto";
import { cpSync, createReadStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statfsSync, statSync, truncateSync } from "node:fs";
import { open } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { isFolder, readJson, stamp, Stop, writeJson, type Places } from "./places.ts";
import { copyVisits, removeOld, type Copied } from "./photos.ts";
import type { Counts, Postgres } from "./postgres.ts";
import type { ShopSettings } from "./settings.ts";

const DAY = 86_400_000;
const MINUTE = 60_000;
/** These many copies stay, however old they are. The shop may be closed for weeks. */
const ALWAYS_KEEP = 3;
const beforeRestore = (database: string) => `${database}_before_`;
/** Name for the database a restore puts aside. */
export const aside = (database: string, now: Date) => beforeRestore(database) + stamp(now).replaceAll("-", "");

/** backup.json in the folder of one night. */
export interface Night {
  format: 1;
  madeAt: string;
  shop: string;
  version: string | null;
  /** The PostgreSQL data folder this copy came from. */
  cluster: string;
  dumpSha256: string;
  /** Rows of each table, counted in a database made from this very dump. */
  rows: Counts;
  photos: { booth: Copied | null; media: Copied | null };
  /** What could not be copied, in words for the owner. */
  problems: string[];
}

export type Place = "outer" | "inner";
export interface Good {
  madeAt: string;
  place: Place;
  folder: string;
  seconds: number;
  problems: string[];
}
/** state/backup.json: for the state check, and for whoever shows it to staff. */
export interface BackupState {
  last: Good | null;
  lastOuter: Good | null;
  failure: { at: string; message: string } | null;
}

export const backupState = (places: Places): BackupState =>
  readJson<BackupState>(places.state("backup.json")) ?? { last: null, lastOuter: null, failure: null };

/** A plain folder may be left under /Volumes when a disk was pulled out, so it must really be another disk. */
export function outerDisk(name: string, volumes = process.env.CUMULUS_VOLUMES ?? "/Volumes"): string | null {
  const folder = path.join(volumes, name);
  const disk = statSync(folder, { throwIfNoEntry: false });
  return disk?.isDirectory() && disk.dev !== statSync(volumes).dev ? folder : null;
}

/** The folder of this shop on a disk, or on the inner one. */
export const backupRoot = (places: Places, s: ShopSettings, place: Place): string | null => {
  if (place === "inner") return places.innerBackup;
  const disk = outerDisk(s.backup.disk);
  return disk && path.join(disk, `cumulus-${s.shop.code}`);
};

/** The last closing time that has passed. */
export function lastClosing(now: Date, time: string): Date {
  const [hours, minutes] = time.split(":").map(Number);
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
  return at <= now ? at : new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, hours, minutes);
}

export interface Due {
  now: Date;
  time: string;
  state: BackupState;
  /** When the last shift was closed. */
  shiftClosed: Date | null;
  outerThere: boolean;
}

/** Asked every minute. Says why a backup is needed now, or null. */
export function whyDue({ now, time, state, shiftClosed, outerThere }: Due): string | null {
  if (state.failure && now.getTime() - Date.parse(state.failure.at) < 10 * MINUTE) return null;
  if (!state.last) return "first";
  const last = new Date(state.last.madeAt);
  if (last < lastClosing(now, time)) return "closing time";
  if (shiftClosed && last < shiftClosed) return "a shift was closed";
  if (outerThere && state.last.place === "inner") return "the outer disk is back";
  return null;
}

export function shiftClosed(places: Places): Date | null {
  const dir = places.data("shift-dumps");
  if (!existsSync(dir)) return null;
  const times = readdirSync(dir).filter((name) => name.endsWith(".dump")).map((name) => statSync(path.join(dir, name)).mtimeMs);
  return times.length > 0 ? new Date(Math.max(...times)) : null;
}

/** The nights in a folder, newest first. A folder without a whole backup.json does not count. */
export function nights(root: string): { name: string; folder: string; night: Night }[] {
  const dir = path.join(root, "nights");
  if (!isFolder(dir)) return [];
  return readdirSync(dir).filter((name) => /^\d{4}-\d\d-\d\d_/.test(name) && !name.endsWith(".part")).sort().reverse().flatMap((name) => {
    const night = readJson<Night>(path.join(dir, name, "backup.json"));
    return night?.format === 1 ? [{ name, folder: path.join(dir, name), night }] : [];
  });
}

export async function sha256(file: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

async function toDisk(file: string): Promise<void> {
  const handle = await open(file, "r");
  await handle.sync().finally(() => handle.close());
}

/** Only one of install, backup and restore at a time. The socket is free again as soon as its program ends, however it ends. */
export async function alone<T>(places: Places, work: () => Promise<T>): Promise<T> {
  const door = path.join(places.run, "busy.sock");
  const listen = () => new Promise<net.Server | null>((resolve, reject) => {
    const server = net.createServer((caller) => caller.destroy());
    server.on("error", (err: NodeJS.ErrnoException) => (err.code === "EADDRINUSE" ? resolve(null) : reject(err)));
    server.listen(door, () => resolve(server));
  });
  const answers = () => new Promise<boolean>((resolve) => {
    const caller = net.connect(door, () => (caller.destroy(), resolve(true)));
    caller.on("error", () => resolve(false));
  });
  let server = await listen();
  if (!server && !(await answers())) {
    rmSync(door, { force: true });
    server = await listen();
  }
  if (!server) throw new Busy("Đang có một lần sao lưu, cài đặt hoặc khôi phục khác chạy. Đợi xong rồi thử lại.");
  try {
    return await work();
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}
export class Busy extends Stop {}

export interface BackupOptions {
  now?: Date;
  /** False for the backup that starts by itself: it never covers up a database that lost everything. */
  byHand: boolean;
}

/** One backup: the database, the settings, the photos. Returns what it did, or throws and leaves the older ones alone. */
export async function backup(places: Places, s: ShopSettings, pg: Postgres, options: BackupOptions): Promise<Good> {
  const now = options.now ?? new Date();
  const state = backupState(places);
  try {
    const good = await make(places, s, pg, now, options.byHand);
    writeJson(places.state("backup.json"), { last: good, lastOuter: good.place === "outer" ? good : state.lastOuter, failure: null } satisfies BackupState);
    return good;
  } catch (err) {
    writeJson(places.state("backup.json"), { ...state, failure: { at: now.toISOString(), message: (err as Error).message } } satisfies BackupState);
    throw err;
  }
}

async function make(places: Places, s: ShopSettings, pg: Postgres, now: Date, byHand: boolean): Promise<Good> {
  const started = Date.now();
  if (!pg.isUp()) throw new Stop("Database chưa chạy nên chưa sao lưu được.");
  const outer = backupRoot(places, s, "outer");
  const place: Place = outer ? "outer" : "inner";
  const root = outer ?? places.innerBackup;
  const cluster = pg.clusterId();
  const newest = [root, places.innerBackup].flatMap((r) => nights(r).slice(0, 1)).sort((a, b) => (a.name < b.name ? 1 : -1))[0];
  if (!byHand && newest && newest.night.cluster !== cluster) {
    throw new Stop("Database này mới tạo, không phải cái đã sao lưu. Muốn lấy lại dữ liệu: ./shop restore latest. Muốn giữ cái mới: ./shop backup");
  }

  const name = stamp(now);
  const folder = path.join(root, "nights", name);
  const part = `${folder}.part`;
  mkdirSync(path.join(root, "nights"), { recursive: true, mode: 0o700 });
  // What an earlier backup left when the Mac was switched off in the middle of it.
  for (const old of readdirSync(path.join(root, "nights"))) {
    if (old.endsWith(".part")) rmSync(path.join(root, "nights", old), { recursive: true, force: true });
  }
  mkdirSync(part, { mode: 0o700 });
  try {
    const dump = path.join(part, "database.dump");
    pg.dump(dump);
    await toDisk(dump);
    const rows = readBack(pg, dump);

    const kept = path.join(part, "settings");
    mkdirSync(kept, { mode: 0o700 });
    cpSync(places.settings, path.join(kept, "shop.json"));
    cpSync(places.secrets, path.join(kept, "secrets"), { recursive: true });

    const problems: string[] = [];
    const photos = async (what: string, from: string, to: string, inside?: string) => {
      try {
        return await copyVisits(from, path.join(root, "photos", to), { days: s.backup.keepPhotoDays, now, ...(inside ? { inside } : {}) });
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        problems.push(code === "EPERM" || code === "EACCES"
          ? `Chưa chép được ${what}: macOS chưa cho phép. Vào System Settings, Privacy & Security, Full Disk Access, thêm ${places.backupRunner}`
          : `Chưa chép được ${what}: ${(err as Error).message}`);
        return null;
      }
    };
    const night: Night = {
      format: 1, madeAt: now.toISOString(), shop: s.shop.code, cluster, rows, problems,
      version: existsSync(places.current) ? readVersion(places.current) : null,
      dumpSha256: await sha256(dump),
      photos: {
        booth: await photos("ảnh của app buồng", places.boothVisits, "booth"),
        // Small pictures and the archive can be made again from the originals.
        media: await photos("ảnh chờ lên cloud", path.join(places.data("media"), "visits"), "media", "original"),
      },
    };
    writeJson(path.join(part, "backup.json"), night);
    renameSync(part, folder);
    await toDisk(path.dirname(folder));
    await tidy(s, pg, now, new Set([root, places.innerBackup]));
    return { madeAt: night.madeAt, place, folder, seconds: Math.round((Date.now() - started) / 1000), problems };
  } catch (err) {
    rmSync(part, { recursive: true, force: true });
    throw err;
  }
}

export const readVersion = (release: string) => readJson<{ version: string }>(path.join(release, "version.json"))?.version ?? null;

/** The dump goes into an empty database once. What cannot be read back is no backup. */
function readBack(pg: Postgres, dump: string): Counts {
  const scratch = `${pg.database}_check`;
  pg.drop(scratch);
  pg.create(scratch);
  try {
    pg.load(dump, scratch);
    const rows = pg.counts(scratch);
    const missing = Object.keys(pg.counts(pg.database)).filter((table) => !(table in rows));
    if (missing.length > 0) throw new Error(`the dump has no ${missing.join(", ")}`);
    return rows;
  } finally {
    pg.drop(scratch);
  }
}

/** Photos leave by their own age, not by the age of the night they were copied in. */
async function tidy(s: ShopSettings, pg: Postgres, now: Date, roots: Set<string>): Promise<void> {
  const limit = now.getTime() - s.backup.keepDays * DAY;
  for (const root of roots) {
    for (const old of nights(root).slice(ALWAYS_KEEP)) {
      if (Date.parse(old.night.madeAt) < limit) rmSync(old.folder, { recursive: true, force: true });
    }
    for (const kind of ["booth", "media"]) await removeOld(path.join(root, "photos", kind), s.backup.keepPhotoDays, now);
  }
  // The database a restore put aside.
  for (const database of pg.databases()) {
    // The names sort by time.
    if (database.startsWith(beforeRestore(pg.database)) && database < aside(pg.database, new Date(limit))) pg.drop(database);
  }
}

const LOG_LIMIT = 20 * 1024 * 1024;

/**
 * launchd keeps the log files open and only ever adds to them, so a file is copied away and emptied in its place.
 * A few lines written in between can be lost.
 */
export function trimLogs(dir: string, limit = LOG_LIMIT): string[] {
  const trimmed: string[] = [];
  for (const name of existsSync(dir) ? readdirSync(dir) : []) {
    const file = path.join(dir, name);
    if (!name.endsWith(".log") || statSync(file).size <= limit) continue;
    cpSync(file, `${file}.old`);
    truncateSync(file);
    trimmed.push(name);
  }
  return trimmed;
}

export const freeBytes = (dir: string): number => {
  const disk = statfsSync(dir);
  return disk.bavail * disk.bsize;
};
