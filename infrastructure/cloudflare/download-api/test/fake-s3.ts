/**
 * A tiny S3 compatible storage for tests, because the local R2 of wrangler has no signed links. It checks
 * every signature on its own, without the signing library of the Worker, and refuses what R2 would refuse.
 */
import { createHash, createHmac } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export const FAKE_KEYS = { accessKeyId: "test-access", secretAccessKey: "test-secret", bucket: "photos", region: "auto" };

export interface StoredObject {
  body: Buffer;
  headers: Record<string, string>;
}

const hmac = (key: string | Buffer, text: string) => createHmac("sha256", key).update(text).digest();
const strict = (text: string) =>
  encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export class FakeS3 {
  readonly objects = new Map<string, StoredObject>();
  /** Every upload that arrived whole, in order. */
  readonly uploads: string[] = [];
  /** Cuts the line once, in the middle of this file, after so many bytes. */
  cutOnce: { file: string; after: number } | null = null;
  /** Nothing gets through while this is on. */
  offline = false;
  /** Makes every upload take at least this long. */
  delayMs = 0;
  /** Small pages, so that lists come in several parts. */
  pageSize = 1000;
  /** The CORS rule of the bucket. */
  pageOrigin = "";
  readonly #server = createServer((req, res) => {
    this.#serve(req, res).catch((err) => {
      if (!res.headersSent && !res.destroyed) res.writeHead(500).end(String(err));
    });
  });

  async listen(port = 0): Promise<string> {
    await new Promise<void>((done) => this.#server.listen(port, "127.0.0.1", done));
    return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}`;
  }
  async close(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise((done) => this.#server.close(done));
  }

  async #serve(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (this.offline) return void req.socket.destroy();
    const url = new URL(req.url!, `http://${req.headers.host}`);
    if (this.pageOrigin && req.headers.origin === this.pageOrigin) {
      res.setHeader("access-control-allow-origin", this.pageOrigin);
    }
    const refuse = (status: number, code: string) => void res.writeHead(status).end(`<Error><Code>${code}</Code></Error>`);
    const problem = this.#checkSignature(req, url);
    if (problem) {
      req.resume();
      return refuse(403, problem);
    }
    const [, bucket, ...rest] = url.pathname.split("/");
    const key = decodeURIComponent(rest.join("/"));
    if (bucket !== FAKE_KEYS.bucket) return refuse(404, "NoSuchBucket");
    if (req.method === "GET" && !key) return void res.end(this.#list(url));
    if (req.method === "PUT") return this.#put(req, res, key);
    if (req.method === "DELETE") {
      this.objects.delete(key);
      return void res.writeHead(204).end();
    }
    const object = this.objects.get(key);
    if (!object) return refuse(404, "NoSuchKey");
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
    const size = object.body.length;
    if (!range) return void res.writeHead(200, { ...object.headers, "content-length": size, "accept-ranges": "bytes" }).end(object.body);
    const from = Number(range[1]);
    const to = Math.min(range[2] ? Number(range[2]) : size - 1, size - 1);
    res.writeHead(206, { ...object.headers, "content-length": to - from + 1, "content-range": `bytes ${from}-${to}/${size}` });
    res.end(object.body.subarray(from, to + 1));
  }

  async #put(req: IncomingMessage, res: ServerResponse, key: string): Promise<void> {
    const cut = this.cutOnce && key.endsWith(this.cutOnce.file) ? this.cutOnce.after : null;
    if (cut !== null) this.cutOnce = null;
    if (req.headers["content-length"] === undefined) return void res.writeHead(411).end("MissingContentLength");
    const chunks: Buffer[] = [];
    let got = 0;
    for await (const chunk of req) {
      chunks.push(chunk);
      got += chunk.length;
      if (cut !== null && got >= cut) return void req.socket.destroy();
    }
    if (this.delayMs) await new Promise((done) => setTimeout(done, this.delayMs));
    const headers: Record<string, string> = {};
    for (const name of ["content-type", "content-disposition"]) {
      const value = req.headers[name];
      if (typeof value === "string") headers[name] = value;
    }
    this.objects.set(key, { body: Buffer.concat(chunks), headers });
    this.uploads.push(key);
    res.writeHead(200).end();
  }

  #list(url: URL): string {
    const keys = [...this.objects.keys()].filter((k) => k.startsWith(url.searchParams.get("prefix") ?? "")).sort();
    const start = url.searchParams.get("continuation-token") ? keys.indexOf(url.searchParams.get("continuation-token")!) : 0;
    const page = keys.slice(start, start + this.pageSize);
    const next = keys[start + this.pageSize];
    return `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><IsTruncated>${next !== undefined}</IsTruncated>${page
      .map((k) => `<Contents><Key>${k}</Key><Size>${this.objects.get(k)!.body.length}</Size></Contents>`)
      .join("")}${next === undefined ? "" : `<NextContinuationToken>${next}</NextContinuationToken>`}</ListBucketResult>`;
  }

  /** AWS signature version 4, written from its public description. Null when the request is allowed. */
  #checkSignature(req: IncomingMessage, url: URL): string | null {
    const inLink = url.searchParams.has("X-Amz-Signature");
    const header = /^AWS4-HMAC-SHA256 Credential=([^,]+), ?SignedHeaders=([^,]+), ?Signature=(\w+)$/.exec(req.headers.authorization ?? "");
    if (!inLink && !header) return "AccessDenied";
    const [credential, signedHeaders, signature] = inLink
      ? ["X-Amz-Credential", "X-Amz-SignedHeaders", "X-Amz-Signature"].map((n) => url.searchParams.get(n) ?? "")
      : header!.slice(1);
    const at = inLink ? url.searchParams.get("X-Amz-Date")! : String(req.headers["x-amz-date"]);
    const [accessKey, day, region, service] = credential!.split("/");
    if (accessKey !== FAKE_KEYS.accessKeyId || region !== FAKE_KEYS.region || service !== "s3") return "InvalidAccessKeyId";
    const signedAt = Date.parse(at.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z"));
    const lives = inLink ? Number(url.searchParams.get("X-Amz-Expires")) : 900;
    if (!(lives >= 1 && lives <= 604_800)) return "AuthorizationQueryParametersError";
    if (Date.now() > signedAt + lives * 1000) return "ExpiredRequest";
    const names = signedHeaders!.split(";");
    const query = [...url.searchParams]
      .filter(([name]) => name !== "X-Amz-Signature")
      .map(([name, value]) => `${strict(name)}=${strict(value)}`)
      .sort()
      .join("&");
    const canonical = [
      req.method,
      url.pathname.split("/").map((part) => strict(decodeURIComponent(part))).join("/"),
      query,
      ...names.map((name) => `${name}:${String(req.headers[name] ?? "").trim()}`),
      "",
      signedHeaders,
      inLink ? "UNSIGNED-PAYLOAD" : String(req.headers["x-amz-content-sha256"]),
    ].join("\n");
    const scope = `${day}/${region}/s3/aws4_request`;
    const toSign = ["AWS4-HMAC-SHA256", at, scope, createHash("sha256").update(canonical).digest("hex")].join("\n");
    let key: Buffer = hmac(`AWS4${FAKE_KEYS.secretAccessKey}`, day!);
    for (const part of [region!, "s3", "aws4_request"]) key = hmac(key, part);
    return hmac(key, toSign).toString("hex") === signature ? null : "SignatureDoesNotMatch";
  }
}
