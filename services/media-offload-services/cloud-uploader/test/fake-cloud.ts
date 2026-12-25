/**
 * A cloud in memory for the uploader's tests, following shared-contracts/api/media.md section 3. The
 * contract test of the real cloud also runs against this file, so the two cannot drift apart:
 *
 *   node test/fake-cloud.ts 24090
 */
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { pathToFileURL } from "node:url";
import { checkShape } from "./shapes.ts";

export const SHOP_KEY = `ccs_${"k".repeat(43)}`;

export interface FakeVisit {
  id: string;
  info: any;
  open: boolean;
  request: any;
  readyAt: number | null;
}
interface Wanted {
  key: string;
  bytes: number;
  type: string;
}

export class FakeCloud {
  readonly visits = new Map<string, FakeVisit>();
  readonly objects = new Map<string, Buffer>();
  /** Every upload that arrived whole, in order. */
  readonly uploads: string[] = [];
  /** Every call, like "PUT <code>" or "POST <code>/ready". */
  readonly calls: string[] = [];
  url = "";
  /** Nothing gets through while this is on. */
  offline = false;
  /** Cuts the next upload after this many bytes. */
  cutNextUploadAfter: number | null = null;
  /** The next upload arrives and is never answered. */
  hangNextUpload = false;
  /** Does the work of the next call that contains this text but loses the answer. */
  loseAnswerTo: string | null = null;
  /** Answers calls about these codes with this status and error code. */
  readonly refuse = new Map<string, [number, string]>();
  /** Runs before each upload is answered. */
  onUpload: (key: string) => Promise<void> | void = () => {};
  readonly #server = createServer((req, res) => {
    this.#serve(req, res).catch((err) => {
      if (!res.headersSent && !res.destroyed) res.writeHead(500).end(String(err?.stack ?? err));
    });
  });

  async listen(port = 0): Promise<string> {
    await new Promise<void>((done) => this.#server.listen(port, "127.0.0.1", done));
    this.url = `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
    return this.url;
  }
  async close(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise((done) => this.#server.close(done));
  }

  async #serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (this.offline) return void req.socket.destroy();
    const path = new URL(req.url!, this.url).pathname;
    if (path.startsWith("/storage/")) return this.#store(req, res, decodeURIComponent(path.slice("/storage/".length)));
    const answer = (status: number, body: unknown) => {
      const lost = this.loseAnswerTo !== null && path.endsWith(this.loseAnswerTo);
      if (lost) {
        this.loseAnswerTo = null;
        return void req.socket.destroy();
      }
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    };
    const error = (status: number, code: string) => answer(status, { error: { code, message: "from the fake cloud" } });
    let text = "";
    for await (const chunk of req) text += chunk;
    const [, code = "", action = ""] = /^\/ingest\/sessions\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [];
    this.calls.push(`${req.method} ${path.slice("/ingest/sessions/".length)}`);
    if (req.headers.authorization !== `Shop ${SHOP_KEY}`) return error(401, "unauthorized_shop");
    if (!/^[A-Za-z0-9_-]{22}$/.test(code)) return error(400, "invalid_request");
    const refused = this.refuse.get(code);
    if (refused) return error(...refused);
    const body = text ? JSON.parse(text) : undefined;

    if (req.method === "PUT") {
      if (checkShape("media.CloudVisit", body)) return error(400, "invalid_request");
      const known = this.visits.get(code);
      const visit = known ?? { id: randomUUID(), info: body, open: false, request: null, readyAt: null };
      visit.info = body;
      visit.open ||= body.digitalIncluded;
      this.visits.set(code, visit);
      return answer(known ? 200 : 201, state(visit));
    }
    if (action === "uploads" && checkShape("media.UploadRequest", body)) return error(400, "invalid_request");
    const visit = this.visits.get(code);
    if (!visit) return error(404, "visit_not_found");
    if (action === "unlock") {
      visit.open = true;
      return answer(200, state(visit));
    }
    if (action === "uploads") {
      if (visit.readyAt) return error(409, "visit_ready");
      visit.request = body;
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
      const uploads = this.#missing(visit).map(({ key, type }) => (
        { key, url: `${this.url}/storage/${key}`, headers: { "content-type": type }, expiresAt }
      ));
      return answer(200, { uploads });
    }
    if (action === "ready") {
      if (!visit.readyAt && (!visit.request || this.#missing(visit).length > 0)) return error(409, "files_missing");
      visit.readyAt ??= Date.now();
      return answer(200, state(visit));
    }
    return error(404, "route_not_found");
  }

  #missing(visit: FakeVisit): Wanted[] {
    const folder = `visits/${visit.id}`;
    const files: any[] = visit.request.files;
    const wanted: Wanted[] = [
      ...files.map((f) => ({ key: `${folder}/thumb/${f.name}.jpg`, bytes: f.thumb.bytes, type: "image/jpeg" })),
      ...files.map((f) => ({ key: `${folder}/preview/${f.name}.jpg`, bytes: f.preview.bytes, type: "image/jpeg" })),
      ...files.map((f) => ({ key: `${folder}/original/${f.name}`, bytes: f.bytes, type: f.contentType })),
      { key: `${folder}/all.zip`, bytes: visit.request.zip.bytes, type: "application/zip" },
    ];
    return wanted.filter((o) => this.objects.get(o.key)?.length !== o.bytes);
  }

  async #store(req: IncomingMessage, res: ServerResponse, key: string): Promise<void> {
    const cut = this.cutNextUploadAfter;
    this.cutNextUploadAfter = null;
    const hang = this.hangNextUpload;
    this.hangNextUpload = false;
    const chunks: Buffer[] = [];
    let got = 0;
    for await (const chunk of req) {
      chunks.push(chunk);
      got += chunk.length;
      if (cut !== null && got >= cut) return void req.socket.destroy();
    }
    if (hang) return;
    if (req.headers["content-length"] !== String(got)) return void res.writeHead(411).end();
    this.objects.set(key, Buffer.concat(chunks));
    this.uploads.push(key);
    await this.onUpload(key);
    res.writeHead(200).end();
  }
}

function state(visit: FakeVisit) {
  const expiresAt = new Date((visit.readyAt ?? Date.now()) + 30 * 86_400_000).toISOString();
  return { status: !visit.readyAt ? "processing" : visit.open ? "ready" : "locked", expiresAt };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log(`fake cloud at ${await new FakeCloud().listen(Number(process.argv[2] ?? 24090))}, shop key ${SHOP_KEY}`);
}
