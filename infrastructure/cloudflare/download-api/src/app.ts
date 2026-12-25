import { readUploads, readVisit } from "./check.ts";
import { ApiError, invalidRequest, rateLimited } from "./errors.ts";
import * as ingest from "./ingest.ts";
import * as page from "./page.ts";
import { isCode, isShopKey } from "./secrets.ts";
import type { Ctx } from "./visits.ts";

export interface Limiter {
  /** Counts `delta` calls for this key, or says no when it already had too many this minute. */
  limit(options: { key: string; delta?: number }): Promise<{ success: boolean }>;
}
export interface AppCtx extends Ctx {
  limiter: Limiter;
  /** The address of the download page, the only one browsers may call from. */
  pageOrigin: string;
}

/**
 * A wrong code or key counts as this many calls, so somebody guessing is stopped after a handful while
 * phones that share one address (shop Wi-Fi, mobile networks) can still open their own photos.
 */
const WRONG_COSTS = 20;
/** 60 files with every field at its longest are far below this. */
const MAX_BODY = 100_000;

export async function handle(request: Request, ctx: AppCtx): Promise<Response> {
  const [area, sessions, code = "", ...rest] = new URL(request.url).pathname.split("/").slice(1);
  try {
    if (area === "download" && sessions === "download-sessions") {
      return withCors(request, ctx, await answer(() => pageRoutes(request, ctx, code, rest)));
    }
    if (area === "ingest" && sessions === "sessions") return await answer(() => shopRoutes(request, ctx, code, rest));
    return await answer(() => Promise.reject(routeNotFound()));
  } catch (err) {
    // Only the kind of error: the address of the request holds the customer's code.
    console.error("request failed", { area, method: request.method, error: String(err) });
    return json(500, errorBody("internal", "something went wrong"));
  }
}

const routeNotFound = () => new ApiError(404, "route_not_found", "not found");
const errorBody = (code: string, message: string) => ({ error: { code, message } });

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/** Runs a route and turns the errors meant for the caller into answers. */
async function answer(route: () => Promise<{ status?: number; body: unknown } | Response>): Promise<Response> {
  try {
    const result = await route();
    return result instanceof Response ? result : json(result.status ?? 200, result.body);
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    const res = json(err.status, errorBody(err.code, err.message));
    if (err.status === 429) res.headers.set("retry-after", "60");
    return res;
  }
}

function withCors(request: Request, ctx: AppCtx, res: Response): Response {
  res.headers.set("vary", "origin");
  if (request.headers.get("origin") === ctx.pageOrigin) {
    res.headers.set("access-control-allow-origin", ctx.pageOrigin);
    res.headers.set("access-control-allow-methods", "GET, POST");
    res.headers.set("access-control-allow-headers", "content-type");
    res.headers.set("access-control-max-age", "86400");
  }
  return res;
}

/** Counts the call, then counts it again and harder when it turns out to be a guess. */
async function guarded<T>(request: Request, ctx: AppCtx, who: string, work: () => Promise<T>, isGuess: (e: ApiError) => boolean) {
  const key = `${who}:${callerOf(request.headers.get("cf-connecting-ip") ?? "")}`;
  if (!(await ctx.limiter.limit({ key })).success) throw rateLimited();
  try {
    return await work();
  } catch (err) {
    if (err instanceof ApiError && isGuess(err)) await ctx.limiter.limit({ key, delta: WRONG_COSTS });
    throw err;
  }
}

/** One home or phone gets a whole /64 of IPv6 addresses, so those count as one caller. */
export function callerOf(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail = ""] = ip.split("::");
  const front = head.split(":").filter(Boolean);
  const back = tail.split(":").filter(Boolean);
  const all = ip.includes("::") ? [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back] : front;
  return all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "").toLowerCase()).join(":");
}

async function pageRoutes(request: Request, ctx: AppCtx, code: string, rest: string[]) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  let run: () => Promise<unknown>;
  if (request.method === "GET" && rest.length === 0) run = () => page.getSession(ctx, code);
  else if (request.method === "POST" && rest.length === 1 && rest[0] === "unlock") run = () => page.startUnlock(ctx, code);
  else if (request.method === "GET" && rest.length === 2 && rest[0] === "unlock") run = () => page.unlockStatus(ctx, code);
  else throw routeNotFound();
  const body = await guarded(request, ctx, "page", async () => {
    // Not even worth a question to the database, but still a guess.
    if (!isCode(code)) throw new ApiError(404, "visit_not_found", "no such visit");
    return run();
  }, (e) => e.status === 404);
  return { body };
}

async function shopRoutes(request: Request, ctx: AppCtx, code: string, rest: string[]) {
  const shop = await guarded(request, ctx, "shop", async () => {
    const key = /^Shop (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
    const found = isShopKey(key) ? await ingest.findShop(ctx, key) : null;
    if (!found) throw new ApiError(401, "unauthorized_shop", "missing or wrong shop key");
    return found;
  }, (e) => e.status === 401);
  if (!isCode(code)) throw invalidRequest("the code is not valid");

  switch (`${request.method} ${rest.join("/")}`) {
    case "PUT ": {
      const { created, state } = await ingest.putVisit(ctx, shop, code, readVisit(await readJson(request)));
      return { status: created ? 201 : 200, body: state };
    }
    case "POST uploads":
      return { body: await ingest.createUploads(ctx, shop, code, readUploads(await readJson(request))) };
    case "POST ready":
      return { body: await ingest.markReady(ctx, shop, code) };
    case "POST unlock":
      return { body: await ingest.unlockVisit(ctx, shop, code) };
    default:
      throw routeNotFound();
  }
}

async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw invalidRequest("the body is too large");
  try {
    return JSON.parse(text);
  } catch {
    throw invalidRequest("bad json");
  }
}
