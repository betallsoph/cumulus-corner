/**
 * The whole way of a photo on one machine: a booth's calls, the real uploader as a process of its own, the
 * real Worker and the built page in Cloudflare's runtime, PostgreSQL for both sides and a small S3 storage.
 */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { FakeS3 } from "../../../../infrastructure/cloudflare/download-api/test/fake-s3.ts";
import { freshDatabase } from "../../../../infrastructure/cloudflare/download-api/test/helpers.ts";
import { freePort, startWorker, startWrangler } from "../../../../infrastructure/cloudflare/download-api/test/wrangler.ts";
import { gatewayHeaders, info, media, TYPES } from "../test/helpers.ts";

const root = path.resolve(import.meta.dirname, "../../../..");
const service = path.resolve(import.meta.dirname, "..");

export type Stack = Awaited<ReturnType<typeof startStack>>;

export async function startStack() {
  const cleanUp: (() => Promise<unknown> | void)[] = [];
  const stop = async () => {
    for (const step of cleanUp.reverse()) await step();
  };
  try {
    const s3 = new FakeS3();
    const storage = await s3.listen(await freePort(24070, 24074));
    cleanUp.push(() => s3.close());
    const cloudDb = await freshDatabase();
    cleanUp.push(cloudDb.drop);

    // The page is built with the address of the API, and the API only answers the page's address.
    const pagePort = await freePort(24085, 24087);
    const pageOrigin = `http://127.0.0.1:${pagePort}`;
    s3.pageOrigin = pageOrigin;
    const worker = await startWorker({ databaseUrl: cloudDb.url, storage, pageOrigin, ports: [24075, 24084] });
    cleanUp.push(worker.stop);
    execFileSync("npm", ["run", "build"], {
      cwd: path.join(root, "web/download-portal"), env: { ...process.env, PUBLIC_DOWNLOAD_API: `${worker.base}/download` }, stdio: "pipe",
    });
    const page = await startWrangler(path.join(root, "infrastructure/cloudflare/download-page"), [], {}, [pagePort, pagePort + 6]);
    cleanUp.push(page.stop);
    if (page.base !== pageOrigin) throw new Error("the port of the page was taken");

    const shopDb = await freshShopDatabase(cloudDb.admin);
    cleanUp.push(shopDb.drop);
    const uploader = new UploaderProcess(shopDb.url, worker.base, cloudDb.keys.DL01, await freePort(24093, 24099));
    cleanUp.push(() => uploader.remove());
    await uploader.start();
    return { s3, cloudDb, worker, pageOrigin, uploader, stop };
  } catch (err) {
    await stop();
    throw err;
  }
}

async function freshShopDatabase(admin: (sql: string) => Promise<unknown>) {
  const name = `download_cloud_shop_${randomBytes(6).toString("hex")}`;
  await admin(`CREATE DATABASE ${name}`);
  const url = new URL(process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/postgres");
  url.pathname = `/${name}`;
  return { url: url.toString(), drop: () => admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`) };
}

export class UploaderProcess {
  readonly #env: Record<string, string>;
  readonly #dir = mkdtempSync(path.join(tmpdir(), "photos-e2e-"));
  readonly base: string;
  #child: ChildProcess | null = null;
  log = "";

  constructor(databaseUrl: string, cloudUrl: string, shopKey: string, port: number) {
    this.base = `http://127.0.0.1:${port}`;
    const settings = path.join(this.#dir, "settings.json");
    writeFileSync(settings, JSON.stringify({ boothDevices: { "booth-a": 1 }, upload: { quietSeconds: 0.5, retryFirstSeconds: 0.2 } }));
    this.#env = {
      DATABASE_URL: databaseUrl, CLOUD_URL: cloudUrl, CLOUD_SHOP_KEY: shopKey, MEDIA_DIR: path.join(this.#dir, "media"),
      MEDIA_SETTINGS: settings, MEDIA_LISTEN: `127.0.0.1:${port}`,
    };
  }

  async start(): Promise<void> {
    const child = spawn(process.execPath, ["src/main.ts"], { cwd: service, env: { ...process.env, ...this.#env }, stdio: ["ignore", "pipe", "pipe"] });
    this.#child = child;
    for (const stream of [child.stdout!, child.stderr!]) stream.on("data", (chunk) => (this.log += chunk));
    await until("the uploader answers", () => fetch(`${this.base}/healthz`).then((r) => r.ok, () => false), () => this.log);
  }

  /** SIGKILL is a power cut, SIGTERM a normal restart. */
  async kill(signal: NodeJS.Signals): Promise<void> {
    const child = this.#child;
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const gone = new Promise((done) => child.once("close", done));
    child.kill(signal);
    await gone;
  }

  async remove(): Promise<void> {
    await this.kill("SIGTERM");
    rmSync(this.#dir, { recursive: true, force: true });
  }

  async #call(method: string, url: string, body: string | Buffer | undefined, contentType: string) {
    const res = await fetch(`${this.base}/booth/sessions/${url}`, {
      method, headers: { ...gatewayHeaders("booth-a"), ...(body === undefined ? {} : { "content-type": contentType }) },
      ...(body === undefined ? {} : { body: typeof body === "string" ? body : new Uint8Array(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${url.slice(0, 4)}: ${res.status} ${text}`);
    return JSON.parse(text) as { state: string };
  }
  /** What a booth does as soon as it has the code. Also how a copy bought later is reported. */
  announce(code: string, over: Record<string, unknown> = {}) {
    return this.#call("PUT", code, JSON.stringify(info(over)), "application/json");
  }
  async send(code: string, files: Record<string, Buffer>) {
    for (const [name, body] of Object.entries(files)) await this.#call("PUT", `${code}/files/${name}`, body, TYPES[name.split(".")[1]!]!);
    const list = { files: Object.entries(files).map(([name, body]) => ({ name, bytes: body.length })) };
    return this.#call("POST", `${code}/complete`, JSON.stringify(list), "application/json");
  }
  async uploaded(code: string): Promise<void> {
    await until("the visit is in the cloud", async () => (await this.#call("GET", code, undefined, "")).state === "uploaded", () => this.log);
  }
}

export async function until(what: string, check: () => Promise<boolean> | boolean, log: () => string = () => ""): Promise<void> {
  const end = Date.now() + 40_000;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`never happened: ${what}\n${log().slice(-3000)}`);
    await new Promise((done) => setTimeout(done, 100));
  }
}

export async function visitFiles(): Promise<Record<string, Buffer>> {
  return {
    "sheet-1.png": await media.sheet(), "photo-1.jpg": await media.photo(), "photo-2.jpg": await media.sideways(),
    "gif-1.gif": await media.gif(), "video-1.mp4": media.video(),
  };
}
