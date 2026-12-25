import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { run, Stop, writeFile, type Places } from "./places.ts";

/** In the order they start. Each service waits by itself until PostgreSQL answers, so the order only saves time. */
export const SERVICES = ["postgres", "payment", "media", "print", "gateway"] as const;
export const JOBS = [...SERVICES, "backup", "app"] as const;
export type Job = (typeof JOBS)[number];

export const label = (job: Job) => `com.theCumulusBrand.shop.${job}`;
const domain = () => `gui/${process.getuid!()}`;
const target = (job: Job) => `${domain()}/${label(job)}`;
export const plistFile = (places: Places, job: Job) => path.join(places.agents, `${label(job)}.plist`);

/** What launchd needs to know about a job, from the template in the release. */
export function renderPlist(places: Places, release: string, job: Job): string {
  const template = job === "backup" || job === "app" ? job : "service";
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return readFileSync(path.join(release, "shop-mac", "launchd", `${template}.plist`), "utf8")
    .replaceAll("__LABEL__", label(job))
    .replaceAll("__JOB__", job)
    .replaceAll("__SHOP__", escape(places.base));
}

export function writePlist(places: Places, job: Job, text: string): void {
  mkdirSync(places.agents, { recursive: true });
  writeFile(plistFile(places, job), text, 0o644);
}

export interface JobState {
  loaded: boolean;
  pid: number | null;
  /** How often launchd has started it since it was loaded. */
  runs: number;
}

/** Apple says the output of `print` may change at any time, so only three plain lines are read from it. */
export function parsePrint(text: string): Omit<JobState, "loaded"> {
  const pid = /^\s*pid = (\d+)$/m.exec(text)?.[1];
  const runs = /^\s*runs = (\d+)$/m.exec(text)?.[1];
  return { pid: pid ? Number(pid) : null, runs: Number(runs ?? 0) };
}

export function jobState(job: Job): JobState {
  const done = run("launchctl", ["print", target(job)]);
  return done.code === 0 ? { loaded: true, ...parsePrint(done.out) } : { loaded: false, pid: null, runs: 0 };
}

/** Stops the jobs, the last one first, and returns when they are really gone. */
export async function stopJobs(jobs: readonly Job[] = JOBS): Promise<void> {
  for (const job of [...jobs].reverse()) {
    if (jobState(job).loaded) run("launchctl", ["bootout", target(job)]);
  }
  // `bootout` may come back while the program is still ending, and a new start would then fail.
  for (let i = 0; i < 300; i++) {
    if (jobs.every((job) => !jobState(job).loaded)) return;
    await sleep(200);
  }
  throw new Error("some programs did not stop within a minute");
}

export async function startJobs(places: Places, jobs: readonly Job[] = JOBS): Promise<void> {
  if (run("launchctl", ["print", domain()]).code !== 0) {
    throw new Stop("Phải đăng nhập vào màn hình của máy này trước, rồi mở Terminal ở đó. Vào từ xa bằng ssh thì chưa đủ.");
  }
  for (const job of jobs) {
    if (!existsSync(plistFile(places, job)) || jobState(job).loaded) continue;
    run("launchctl", ["enable", target(job)]);
    let done = { code: 1, out: "", err: "" };
    // Right after a stop launchd sometimes says "in progress".
    for (let i = 0; i < 10 && done.code !== 0; i++) {
      if (i > 0) await sleep(500);
      done = run("launchctl", ["bootstrap", domain(), plistFile(places, job)]);
    }
    if (done.code !== 0) throw new Error(`launchctl bootstrap ${job}: ${done.err.trim()}`);
  }
}

export function restartJob(job: Job): void {
  run("launchctl", ["kickstart", "-k", target(job)]);
}
