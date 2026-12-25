import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeSync } from "node:fs";
import path from "node:path";

/** Something the person at the Mac has to know or do. Shown as it is, without a stack trace. */
export class Stop extends Error {}

/** Where everything of one shop lies. The shop folder is directly in the home folder of the user who runs the shop. */
export class Places {
  readonly base: string;
  readonly home: string;

  constructor(base: string) {
    this.base = path.resolve(base);
    this.home = path.dirname(this.base);
  }

  #in = (...parts: string[]) => path.join(this.base, ...parts);

  get settings() { return this.#in("shop.json"); }
  get secrets() { return this.#in("secrets"); }
  secret = (name: string) => this.#in("secrets", name);
  get releases() { return this.#in("releases"); }
  release = (version: string) => this.#in("releases", version);
  /** A link to the release that runs. Everything launchd starts goes through it. */
  get current() { return this.#in("current"); }
  data = (name: "postgres" | "media" | "print-pictures" | "shift-dumps") => this.#in("data", name);
  get logs() { return this.#in("logs"); }
  get run() { return this.#in("run"); }
  state = (name: string) => this.#in("state", name);
  /** Used while the outer disk is not there. */
  get innerBackup() { return this.#in("backup"); }
  /** Stays when the version changes, because macOS ties its permission to exactly this file. */
  get backupRunner() { return this.#in("bin", "cumulus-backup"); }
  get agents() { return path.join(this.home, "Library", "LaunchAgents"); }
  /** The only folder the booth app may write to, given to it by macOS. */
  get boothApp() { return path.join(this.home, "Library", "Containers", "com.theCumulusBrand.CumulusCorner", "Data", "Library", "Application Support"); }
  get boothSettings() { return path.join(this.boothApp, "booth.json"); }
  get boothVisits() { return path.join(this.boothApp, "Sessions"); }

  prepare(): void {
    for (const dir of [this.base, this.secrets, this.releases, this.#in("data"), this.data("media"), this.data("print-pictures"),
      this.data("shift-dumps"), this.logs, this.run, this.#in("state"), this.innerBackup, this.#in("bin")]) {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      // Customers' photos and keys: nobody else on this Mac may look inside.
      chmodSync(dir, 0o700);
    }
  }
}

/** A half-written file never gets the real name. */
export function writeFile(file: string, text: string, mode = 0o600): void {
  const part = `${file}.${randomBytes(4).toString("hex")}.part`;
  const handle = openSync(part, "wx", mode);
  try {
    writeSync(handle, text);
    fsyncSync(handle);
  } finally {
    closeSync(handle);
  }
  try {
    renameSync(part, file);
  } catch (err) {
    rmSync(part, { force: true });
    throw err;
  }
}

export const readText = (file: string): string | null => (existsSync(file) ? readFileSync(file, "utf8") : null);

export function readJson<T>(file: string): T | null {
  const text = readText(file);
  if (text === null) return null;
  try {
    return JSON.parse(text) as T;
  } catch (err) {
    throw new Stop(`${file}: không đọc được (${(err as Error).message})`);
  }
}

export const writeJson = (file: string, value: unknown) => writeFile(file, `${JSON.stringify(value, null, 2)}\n`);

/** Name for a folder, in the time of the shop: 2026-12-26_21-30-05. */
export function stamp(at: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}_${two(at.getHours())}-${two(at.getMinutes())}-${two(at.getSeconds())}`;
}

export const isFolder = (dir: string) => statSync(dir, { throwIfNoEntry: false })?.isDirectory() ?? false;

export interface Ran {
  code: number;
  out: string;
  err: string;
}

/** Runs a program and waits for it. Nothing secret may be in `args`: other programs can read them. */
export function run(program: string, args: string[], options: { env?: Record<string, string>; input?: string } = {}): Ran {
  const done = spawnSync(program, args, {
    encoding: "utf8",
    env: { ...process.env, ...options.env },
    input: options.input ?? "",
    maxBuffer: 64 * 1024 * 1024,
  });
  return { code: done.error ? 127 : (done.status ?? 1), out: done.stdout ?? "", err: done.error ? done.error.message : (done.stderr ?? "") };
}

export function mustRun(program: string, args: string[], options: { env?: Record<string, string>; input?: string } = {}): string {
  const done = run(program, args, options);
  if (done.code !== 0) throw new Error(`${path.basename(program)} ${args[0] ?? ""}: ${done.err.trim() || `exit ${done.code}`}`);
  return done.out;
}
