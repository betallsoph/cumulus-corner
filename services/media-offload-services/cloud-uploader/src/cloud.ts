/** Calls the cloud: shared-contracts/api/media.md, section 3. */
import { createReadStream } from "node:fs";
import http from "node:http";
import https from "node:https";
import { pipeline } from "node:stream/promises";
import type { Kind } from "./files.ts";

/** No internet, a busy cloud or a wrong shop key. Nothing is wrong with the visit: try again soon. */
export class CloudAway extends Error {
  override name = "CloudAway";
}

/** The cloud answered and does not want this visit. Trying again right away would not help. */
export class CloudRefused extends Error {
  override name = "CloudRefused";
}

export interface CloudVisit {
  boothNumber: number;
  lang: "vi" | "en";
  shotAt: string;
  digitalIncluded: boolean;
}
export interface CloudVisitState {
  status: "processing" | "ready" | "locked" | "expired";
  expiresAt: string;
}
export interface CloudFile {
  name: string;
  kind: Kind;
  contentType: string;
  width: number;
  height: number;
  bytes: number;
  thumb: { bytes: number };
  preview: { bytes: number };
}
export interface UploadLink {
  key: string;
  url: string;
  headers: Record<string, string>;
}

const CALL_MS = 30_000;

export class Cloud {
  readonly #base: string;
  readonly #key: string;
  readonly #stallMs: number;
  /** The last time the cloud itself spoke to us, whatever it said. */
  lastAnswerAt: Date | null = null;

  constructor(url: string, key: string, stallSeconds: number) {
    this.#base = `${url.replace(/\/+$/, "")}/ingest/sessions/`;
    this.#key = key;
    this.#stallMs = stallSeconds * 1000;
  }

  putVisit(code: string, visit: CloudVisit, signal: AbortSignal): Promise<CloudVisitState> {
    return this.#call("PUT", code, visit, signal);
  }
  async uploads(code: string, files: CloudFile[], zipBytes: number, signal: AbortSignal): Promise<UploadLink[]> {
    const body = { files, zip: { bytes: zipBytes } };
    return (await this.#call<{ uploads: UploadLink[] }>("POST", `${code}/uploads`, body, signal)).uploads;
  }
  ready(code: string, signal: AbortSignal): Promise<CloudVisitState> {
    return this.#call("POST", `${code}/ready`, undefined, signal);
  }
  unlock(code: string, signal: AbortSignal): Promise<CloudVisitState> {
    return this.#call("POST", `${code}/unlock`, undefined, signal);
  }

  /** Asks about a code that cannot exist: the cloud checks the key, then refuses, and no visit is touched. */
  async answers(withinMs: number): Promise<boolean> {
    try {
      await this.#call("GET", "check", undefined, AbortSignal.timeout(withinMs));
    } catch (err) {
      return err instanceof CloudRefused;
    }
    return true;
  }

  async #call<T>(method: string, path: string, body: unknown, signal: AbortSignal): Promise<T> {
    let status: number;
    let text: string;
    try {
      const res = await fetch(this.#base + path, {
        method,
        headers: { authorization: `Shop ${this.#key}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(CALL_MS)]),
      });
      status = res.status;
      text = await res.text();
    } catch (err) {
      signal.throwIfAborted();
      throw new CloudAway(`the cloud cannot be reached: ${reason(err)}`);
    }
    let answer: any = null;
    try {
      answer = JSON.parse(text);
    } catch {
      // Not our cloud speaking, but a proxy or a hotel login page.
    }
    if (status >= 200 && status < 300 && answer) {
      this.lastAnswerAt = new Date();
      return answer as T;
    }
    if (status === 401) throw new CloudAway("the cloud does not accept the shop key");
    const code = answer?.error?.code;
    if (status >= 400 && status < 500 && status !== 429 && typeof code === "string" && code !== "route_not_found") {
      this.lastAnswerAt = new Date();
      throw new CloudRefused(`the cloud answered ${status} ${code}`);
    }
    throw new CloudAway(`the cloud answered ${status}`);
  }

  /** Sends one file to storage. Breaks off when nothing moves for a while: a dead line often gives no error. */
  async send(link: UploadLink, file: string, bytes: number, signal: AbortSignal): Promise<void> {
    const source = createReadStream(file, { end: bytes - 1 });
    try {
      const { request } = link.url.startsWith("https:") ? https : http;
      const req = request(link.url, { method: "PUT", headers: { ...link.headers, "content-length": bytes }, signal });
      req.setTimeout(this.#stallMs, () => req.destroy(new Error("nothing moved for too long")));
      const answered = new Promise<number>((resolve, reject) => {
        req.on("error", reject);
        req.on("response", (res) => {
          res.on("error", reject).on("end", () => resolve(res.statusCode ?? 0)).resume();
        });
      });
      const [status] = await Promise.all([answered, pipeline(source, req)]);
      if (status < 200 || status >= 300) throw new Error(`storage answered ${status}`);
    } catch (err) {
      signal.throwIfAborted();
      throw new CloudAway(`an upload broke off: ${reason(err)}`);
    } finally {
      source.destroy();
    }
  }
}

/** Short and without addresses: a signed link in a log would open a customer's photo. */
function reason(err: unknown): string {
  const e = err as { message?: string; code?: string; cause?: { code?: string } };
  return e.cause?.code ?? e.code ?? e.message ?? "unknown";
}
