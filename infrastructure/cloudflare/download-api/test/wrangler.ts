/** Runs the Worker in Cloudflare's own runtime on this machine: no account, nothing leaves the machine. */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { FAKE_KEYS } from "./fake-s3.ts";

export async function freePort(from: number, to: number): Promise<number> {
  for (let port = from; port <= to; port++) {
    const free = await new Promise<boolean>((done) => {
      const probe = createServer().once("error", () => done(false)).listen(port, "127.0.0.1", () => probe.close(() => done(true)));
    });
    if (free) return port;
  }
  throw new Error(`no free port from ${from} to ${to}`);
}

export interface RunningWorker {
  base: string;
  log: () => string;
  stop: () => Promise<void>;
}

export async function startWrangler(dir: string, args: string[], env: Record<string, string>, ports: [number, number]): Promise<RunningWorker> {
  const port = await freePort(...ports);
  const inspector = await freePort(port + 1, ports[1]);
  const state = await mkdtemp(path.join(tmpdir(), "download-api-"));
  const child = spawn(
    process.execPath,
    [path.join(import.meta.dirname, "../node_modules/wrangler/bin/wrangler.js"), "dev", "--ip", "127.0.0.1", "--port", `${port}`,
      "--inspector-port", `${inspector}`, "--persist-to", state, "--show-interactive-dev-session=false", ...args],
    { cwd: dir, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false", ...env }, stdio: ["ignore", "pipe", "pipe"], detached: true },
  );
  let log = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => (log += chunk));
  const ended = new Promise<void>((done) => child.once("close", () => done()));
  const stop = async () => {
    // wrangler starts the runtime as a child of its own; the group takes both down.
    if (child.exitCode === null && child.signalCode === null) process.kill(-child.pid!, "SIGTERM");
    await ended;
    await rm(state, { recursive: true, force: true });
  };
  const base = `http://127.0.0.1:${port}`;
  const until = Date.now() + 60_000;
  while (!(await fetch(base).then(() => true, () => false))) {
    if (Date.now() > until || child.exitCode !== null) {
      await stop();
      throw new Error(`wrangler did not start:\n${log}`);
    }
    await new Promise((done) => setTimeout(done, 200));
  }
  return { base, log: () => log, stop };
}

export function startWorker(options: { databaseUrl: string; storage: string; pageOrigin: string; ports?: [number, number] }) {
  return startWrangler(
    path.resolve(import.meta.dirname, ".."),
    ["--var", `PAGE_ORIGIN:${options.pageOrigin}`, "--var", `STORAGE_ENDPOINT:${options.storage}`,
      "--var", `STORAGE_REGION:${FAKE_KEYS.region}`, "--var", `STORAGE_BUCKET:${FAKE_KEYS.bucket}`,
      "--var", `STORAGE_ACCESS_KEY_ID:${FAKE_KEYS.accessKeyId}`, "--var", `STORAGE_SECRET_ACCESS_KEY:${FAKE_KEYS.secretAccessKey}`],
    { CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: options.databaseUrl },
    options.ports ?? [24010, 24039],
  );
}
