import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import type { TestContext } from "node:test";
import pg from "pg";
import { pino } from "pino";
import sharp from "sharp";
import { createApp, loggerOptions, type App } from "../src/app.ts";
import { makeSettings, type SettingsPatch } from "../src/settings.ts";
import { FakeCloud, SHOP_KEY } from "./fake-cloud.ts";
import { assertShape } from "./shapes.ts";

const ADMIN_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/postgres";
export const BOOTH_1 = "booth-a";
export const BOOTH_2 = "booth-b";

async function admin(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export interface Reply {
  status: number;
  body: any;
}
export interface World {
  app: App;
  cloud: FakeCloud;
  dir: string;
  log: string[];
  base: string;
  call(method: string, path: string, body?: unknown, device?: string): Promise<Reply>;
  file(code: string, name: string, body: Buffer, over?: Record<string, string>): Promise<Reply>;
  /** Waits until this holds, and fails with the log when it never does. */
  until(what: string, check: () => unknown): Promise<void>;
  state(code: string): Promise<string>;
  stop(): Promise<void>;
  start(): Promise<void>;
  sql<T extends pg.QueryResultRow>(text: string, values?: unknown[]): Promise<T[]>;
}

export async function startWorld(t: TestContext, patch: SettingsPatch = {}, options: { cloud?: false; key?: string } = {}): Promise<World> {
  const name = `download_cloud_shop_${randomBytes(6).toString("hex")}`;
  await admin(`CREATE DATABASE ${name}`);
  const databaseUrl = new URL(ADMIN_URL);
  databaseUrl.pathname = `/${name}`;
  const dir = mkdtempSync(path.join(tmpdir(), "cloud-uploader-"));
  const cloud = new FakeCloud();
  await cloud.listen();
  const log: string[] = [];
  const settings = makeSettings({
    boothDevices: { [BOOTH_1]: 1, [BOOTH_2]: 2 },
    ...patch,
    upload: { quietSeconds: 0.05, maxWaitSeconds: 1, retryFirstSeconds: 0.05, retryMaxSeconds: 0.2, stallSeconds: 1, ...patch.upload },
  });
  const pool = new pg.Pool({ connectionString: databaseUrl.toString(), max: 2 });
  let app: App;
  let base = "";
  let running = false;
  const world: World = {
    get app() {
      return app;
    },
    cloud, dir, log,
    get base() {
      return base;
    },
    async start() {
      app = await createApp({
        settings, databaseUrl: databaseUrl.toString(), dir,
        cloud: options.cloud === false ? null : { url: cloud.url, key: options.key ?? SHOP_KEY },
        log: pino({ ...loggerOptions, level: "debug" }, { write: (line: string) => void log.push(line) }),
      });
      base = await app.api.listen({ host: "127.0.0.1", port: 0 });
      running = true;
    },
    async stop() {
      if (running) await app.close();
      running = false;
    },
    async call(method, url, body, device = BOOTH_1) {
      const res = await fetch(`${base}/booth/sessions/${url}`, {
        method,
        headers: { ...gatewayHeaders(device), ...(body === undefined ? {} : { "content-type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return { status: res.status, body: JSON.parse(await res.text()) };
    },
    async file(code, name, body, over = {}) {
      const res = await fetch(`${base}/booth/sessions/${code}/files/${name}`, {
        method: "PUT",
        headers: { ...gatewayHeaders(BOOTH_1), "content-type": TYPES[name.split(".").pop()!] ?? "image/jpeg", ...over },
        body: new Uint8Array(body),
      });
      return { status: res.status, body: JSON.parse(await res.text()) };
    },
    async until(what, check) {
      const end = Date.now() + 15_000;
      while (!(await check())) {
        if (Date.now() > end) throw new Error(`never happened: ${what}\n${log.slice(-20).join("")}`);
        await new Promise((done) => setTimeout(done, 20));
      }
    },
    state: async (code) => (await world.call("GET", code)).body.state,
    sql: async (text, values) => (await pool.query(text, values)).rows,
  };
  t.after(async () => {
    await world.stop();
    await cloud.close();
    await pool.end();
    await admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    rmSync(dir, { recursive: true, force: true });
  });
  await world.start();
  return world;
}

export const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", mp4: "video/mp4" };
export const gatewayHeaders = (device: string) => ({ "x-device-id": device, "x-device-kind": "booth", "x-shop-id": "DL01" });
export const newCode = () => randomBytes(16).toString("base64url");
export const info = (over: Record<string, unknown> = {}) => ({
  sessionId: "ses_1", packageId: "cap-doi", digitalIncluded: true, lang: "vi", shotAt: "2026-12-25T18:30:00+07:00", ...over,
});

/** Noise, so that files have a real size. */
const noise = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#888888", noise: { type: "gaussian", mean: 128, sigma: 40 } } });

let video: Buffer | undefined;
export const media = {
  photo: () => noise(1500, 1000).jpeg().toBuffer(),
  /** Taken with the camera on its side: stored 900 by 600, looked at 600 by 900. */
  sideways: () => noise(900, 600).withMetadata({ orientation: 6 }).jpeg().toBuffer(),
  sheet: () => noise(400, 1200).png().toBuffer(),
  gif: () => noise(320, 240).gif().toBuffer(),
  video(): Buffer {
    if (video) return video;
    const dir = mkdtempSync(path.join(tmpdir(), "video-"));
    const file = path.join(dir, "v.mp4");
    execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-f", "lavfi", "-i", "testsrc=size=640x360:rate=10:duration=2", "-pix_fmt", "yuv420p", file]);
    video = readFileSync(file);
    rmSync(dir, { recursive: true });
    return video;
  },
};

/** A whole visit the way a booth sends it. */
export async function shoot(w: World, over: Record<string, unknown> = {}, files?: Record<string, Buffer>): Promise<string> {
  const code = newCode();
  const all = files ?? { "photo-1.jpg": await media.photo() };
  const created = await w.call("PUT", code, info(over));
  if (created.status !== 201) throw new Error(JSON.stringify(created));
  for (const [name, body] of Object.entries(all)) {
    const sent = await w.file(code, name, body);
    if (sent.status !== 201) throw new Error(JSON.stringify(sent));
    assertShape("media.VisitState", sent.body);
  }
  const done = await w.call("POST", `${code}/complete`, listOf(all));
  if (done.status !== 200) throw new Error(JSON.stringify(done));
  return code;
}
export const listOf = (files: Record<string, Buffer>) => ({
  files: Object.entries(files).map(([name, body]) => ({ name, bytes: body.length })),
});

/** Starts to send a file and hangs up in the middle. */
export function breakOff(w: World, code: string, name: string, body: Buffer): Promise<void> {
  return new Promise((done) => {
    const req = http.request(`${w.base}/booth/sessions/${code}/files/${name}`, {
      method: "PUT",
      headers: { ...gatewayHeaders(BOOTH_1), "content-type": TYPES[name.split(".").pop()!], "content-length": body.length },
    });
    req.on("error", () => done()).on("close", () => done());
    req.write(body.subarray(0, body.length >> 1), () => setTimeout(() => req.destroy(), 50));
  });
}
