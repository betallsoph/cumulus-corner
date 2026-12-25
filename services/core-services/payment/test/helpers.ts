import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import pg from "pg";
import { pino } from "pino";
import { createApp, loggerOptions, type App } from "../src/app.ts";
import { FAKE_SIGNATURE_HEADER, signFake } from "../src/providers/fake.ts";
import type { Provider } from "../src/providers/provider.ts";
import { makeSettings, type SettingsPatch } from "../src/settings.ts";
import { minutes } from "../src/time.ts";

const ADMIN_URL = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/postgres";
export const FAKE_SECRET = "test-secret";
export const POS = "ipad-1";
export const STAFF = "staff-1";
export const BOOTH_1 = "booth-a";
export const BOOTH_2 = "booth-b";
/** 14:00 at the shop on a normal day. */
export const START = "2026-12-22T07:00:00.000Z";

const contracts = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../shared-contracts/schemas");
const ajv = new Ajv2020({ strict: false, allErrors: true });
(addFormatsModule as unknown as (a: Ajv2020) => void)(ajv);
for (const name of ["common", "package", "pos", "addon", "staff", "booth"]) {
  ajv.addSchema(JSON.parse(readFileSync(path.join(contracts, `${name}.schema.json`), "utf8")));
}

/** Fails when `data` is not exactly what shared-contracts promises. `type` looks like "staff.StaffOrder". */
export function assertShape(type: string, data: unknown): void {
  const [file, name] = type.split(".");
  const check = ajv.getSchema(`${file}.schema.json#/$defs/${name}`);
  if (!check) throw new Error(`no schema ${type}`);
  if (!check(data)) throw new Error(`${type}: ${ajv.errorsText(check.errors)}\n${JSON.stringify(data, null, 2)}`);
}

async function admin(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export async function freshDatabase(): Promise<{ url: string; drop: () => Promise<void> }> {
  const name = `payment_test_${randomBytes(6).toString("hex")}`;
  await admin(`CREATE DATABASE ${name}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  return { url: url.toString(), drop: () => admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`) };
}

export interface Reply {
  status: number;
  headers: Record<string, unknown>;
  // Tests read many shapes; assertShape checks them where it matters.
  body: any;
}

export interface World {
  app: App;
  log: string[];
  databaseUrl: string;
  now(): Date;
  /** Moves the clock, then does the work that time triggers. */
  advance(ms: number): Promise<void>;
  pos(method: string, url: string, body?: unknown, device?: string): Promise<Reply>;
  staff(method: string, url: string, body?: unknown): Promise<Reply>;
  booth(method: string, url: string, body?: unknown, device?: string): Promise<Reply>;
  /** Reports transfers the way the fake bank does. */
  bank(...transfers: { ref?: string; amountVnd: number; note: string; minutesAgo?: number }[]): Promise<Reply>;
  /** Stops the service and starts it again on the same database. */
  restart(): Promise<void>;
  sql<T extends pg.QueryResultRow>(text: string, values?: unknown[]): Promise<T[]>;
}

/** Without `providers` the fake bank takes the payments. */
export async function startWorld(t: TestContext, patch: SettingsPatch = {}, providers?: Provider[]): Promise<World> {
  const { url: databaseUrl, drop } = await freshDatabase();
  const settings = makeSettings({ boothDevices: { [BOOTH_1]: 1, [BOOTH_2]: 2 }, ...patch });
  let nowMs = Date.parse(START);
  const log: string[] = [];
  const start = () =>
    createApp({
      settings,
      databaseUrl,
      clock: () => new Date(nowMs),
      log: pino({ ...loggerOptions, level: "debug" }, { write: (line: string) => void log.push(line) }),
      ...(providers ? { providers } : { fakeBankSecret: FAKE_SECRET }),
      autoSweep: false,
    });
  let app = await start();
  let refs = 0;

  const call = async (kind: string, device: string, prefix: string, method: string, url: string, body?: unknown) => {
    const res = await app.api.inject({
      method: method as "GET",
      url: prefix + url,
      headers: {
        "x-device-id": device,
        "x-device-kind": kind,
        "x-shop-id": "DL01",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
    });
    return { status: res.statusCode, headers: res.headers, body: res.body ? JSON.parse(res.body) : null };
  };

  const world: World = {
    get app() {
      return app;
    },
    log,
    databaseUrl,
    now: () => new Date(nowMs),
    async advance(ms) {
      nowMs += ms;
      await app.sweep();
      await app.ctx.live.idle();
    },
    pos: (method, url, body, device = POS) => call("pos-ipad", device, "/pos", method, url, body),
    staff: (method, url, body) => call("staff-pc", STAFF, "/staff", method, url, body),
    booth: (method, url, body, device = BOOTH_1) => call("booth", device, "/booth", method, url, body),
    async bank(...transfers) {
      const payload = JSON.stringify({
        transactions: transfers.map((x) => ({
          id: x.ref ?? `T${++refs}`,
          amountVnd: x.amountVnd,
          note: x.note,
          at: new Date(nowMs - minutes(x.minutesAgo ?? 0)).toISOString(),
        })),
      });
      const res = await app.webhooks.inject({
        method: "POST",
        url: "/webhooks/fake",
        headers: { "content-type": "application/json", [FAKE_SIGNATURE_HEADER]: signFake(FAKE_SECRET, payload) },
        payload,
      });
      return { status: res.statusCode, headers: res.headers, body: JSON.parse(res.body) };
    },
    async restart() {
      await app.close();
      app = await start();
    },
    sql: async (text, values) => (await app.ctx.pool.query(text, values)).rows,
  };
  t.after(async () => {
    await app.close();
    await drop();
  });
  return world;
}

export const HOC_SINH = 39_000;

export function orderRequest(over: Record<string, unknown> = {}) {
  return {
    packageId: "hoc-sinh",
    people: 2,
    zaloPhone: null,
    zaloConsent: false,
    lang: "vi",
    method: "bank",
    ...over,
  };
}

/** A new order from the iPad, checked for status and shape. */
export async function buy(w: World, over: Record<string, unknown> = {}) {
  const res = await w.pos("POST", "/orders", orderRequest(over));
  if (res.status !== 201) throw new Error(`order not created: ${JSON.stringify(res.body)}`);
  assertShape("pos.Order", res.body);
  return res.body;
}

export async function staffOrder(w: World, id: string) {
  const res = await w.staff("GET", `/orders/${id}`);
  assertShape("staff.StaffOrder", res.body);
  return res.body;
}

export async function openShift(w: World, openingAmountVnd = 500_000, staffName = "Lan") {
  const res = await w.staff("POST", "/shift/open", { staffName, openingAmountVnd });
  if (res.status !== 201) throw new Error(`shift not opened: ${JSON.stringify(res.body)}`);
  return res.body;
}

/** A paid order together with its 6-digit code. */
export async function buyTicket(w: World): Promise<{ id: string; code: string; pin: string }> {
  const order = await buy(w);
  await w.bank({ amountVnd: order.amountVnd, note: order.bank.transferNote });
  const paid = (await w.pos("GET", `/orders/${order.id}`)).body;
  return { id: order.id, code: order.code, pin: paid.ticket.pin };
}
