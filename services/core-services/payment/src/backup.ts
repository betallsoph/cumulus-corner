import { spawn } from "node:child_process";
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import type { FastifyBaseLogger } from "fastify";
import type { Settings } from "./settings.ts";
import type { Clock } from "./time.ts";

const FILE = /^payment-.+-\d{8}T\d{6}Z\.dump$/;

/** Copies the whole database after a shift closes. Put `backup.dir` on another disk of the shop server. */
export class Backup {
  readonly #settings: Settings;
  readonly #databaseUrl: string;
  readonly #clock: Clock;
  readonly #log: FastifyBaseLogger;
  #running: Promise<void> = Promise.resolve();

  constructor(settings: Settings, databaseUrl: string, clock: Clock, log: FastifyBaseLogger) {
    this.#settings = settings;
    this.#databaseUrl = databaseUrl;
    this.#clock = clock;
    this.#log = log;
  }

  /** Never blocks or fails the shift close; a problem is written to the log. */
  start(): void {
    const { dir } = this.#settings.backup;
    if (!dir) return;
    this.#running = this.#running
      .then(() => this.#run(dir))
      .catch((err) => this.#log.error({ err }, "backup failed"));
  }

  idle(): Promise<void> {
    return this.#running;
  }

  async #run(dir: string): Promise<void> {
    await mkdir(dir, { recursive: true });
    const now = this.#clock();
    const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
    const file = path.join(dir, `payment-${this.#settings.shop.code}-${stamp}.dump`);
    // Written under another name first, so a half-finished copy never looks like a good one.
    const partial = `${file}.part`;
    try {
      await this.#dump(partial);
      await rename(partial, file);
    } catch (err) {
      await rm(partial, { force: true });
      throw err;
    }
    this.#log.info({ file }, "backup saved");
    const oldest = now.getTime() - this.#settings.backup.keepDays * 24 * 60 * 60 * 1000;
    for (const name of await readdir(dir)) {
      if (!FILE.test(name)) continue;
      const old = path.join(dir, name);
      if ((await stat(old)).mtimeMs < oldest) await rm(old);
    }
  }

  #dump(file: string): Promise<void> {
    return new Promise((resolve, reject) => {
      // The connection goes through the environment so the password never shows in the process list.
      const child = spawn(this.#settings.backup.pgDump, ["--format=custom", "--no-password", `--file=${file}`], {
        env: { ...process.env, ...pgEnv(this.#databaseUrl) },
        stdio: ["ignore", "ignore", "pipe"],
      });
      let stderr = "";
      child.stderr.on("data", (chunk) => {
        stderr = (stderr + chunk).slice(-2000);
      });
      child.on("error", reject);
      child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`pg_dump exit ${code}: ${stderr.trim()}`))));
    });
  }
}

function pgEnv(databaseUrl: string): Record<string, string> {
  const u = new URL(databaseUrl);
  const env: Record<string, string> = {
    PGHOST: u.searchParams.get("host") ?? u.hostname,
    PGPORT: u.port || "5432",
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
  };
  if (u.username) env.PGUSER = decodeURIComponent(u.username);
  if (u.password) env.PGPASSWORD = decodeURIComponent(u.password);
  return env;
}
