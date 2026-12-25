import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createPool, migrate } from "../src/db.ts";
import * as bodySchemas from "../src/http/schemas.ts";
import { maskPhone } from "../src/orders.ts";
import { makeSettings } from "../src/settings.ts";
import { dayRange, minutes, seconds, shopDay } from "../src/time.ts";
import { crc16, vietQr } from "../src/vietqr.ts";
import { assertShape, buy, freshDatabase, openShift, orderRequest, POS, staffOrder, startWorld } from "./helpers.ts";

test("VietQR text matches the published standard", () => {
  // Sample from the NAPAS QR specification, checksum included.
  const sample =
    "00020101021238570010A00000072701270006970403011300110123456780208QRIBFTTA530370454061800005802VN62340107NPS68690819thanh toan don hang6304";
  assert.equal(crc16(sample), "2E2E");
  const qr = vietQr({ bin: "970403", accountNumber: "0011012345678" }, 180_000, "DL1-417 Cumulus");
  assert.ok(qr.startsWith(sample.slice(0, sample.indexOf("62340107"))));
  assert.ok(qr.includes("62190815DL1-417 Cumulus6304"));
  assert.throws(() => vietQr({ bin: "970403", accountNumber: "1" }, 1, "tiền vé"));
});

test("a shop day is a day in Vietnam", () => {
  assert.equal(shopDay(new Date("2026-12-22T16:59:59Z")), "2026-12-22");
  assert.equal(shopDay(new Date("2026-12-22T17:00:00Z")), "2026-12-23");
  assert.equal(dayRange("2026-12-23")!.from.toISOString(), "2026-12-22T17:00:00.000Z");
  for (const bad of ["2026-02-30", "23/12/2026", "", "2026-12-23x"]) assert.equal(dayRange(bad), null);
});

test("settings refuse typos and impossible values", () => {
  assert.equal(makeSettings({ times: { qrMinutes: 5 } }).times.orderKeepMinutes, 30);
  assert.throws(() => makeSettings({ times: { qrMinute: 5 } } as never), /unknown key "times.qrMinute"/);
  assert.throws(() => makeSettings({ times: { qrMinutes: 0 } }), /times.qrMinutes/);
  assert.throws(() => makeSettings({ boothDevices: { x: 0 } }), /boothDevices/);
});

test("staff see a masked phone number, and no number is kept without consent", async (t) => {
  assert.equal(maskPhone("84912345678"), "0912 *** 678");
  const w = await startWorld(t);
  const yes = await buy(w, { zaloPhone: "84912345678", zaloConsent: true });
  const no = await buy(w, { zaloPhone: "84912345678", zaloConsent: false });
  assert.equal(yes.zaloPhone, "84912345678");
  assert.equal((await staffOrder(w, yes.id)).zaloPhone, "0912 *** 678");
  assert.equal(no.zaloPhone, null);
  assert.deepEqual(
    (await w.sql("SELECT zalo_phone, zalo_consent_at IS NOT NULL AS agreed FROM orders ORDER BY number")),
    [{ zalo_phone: "84912345678", agreed: true }, { zalo_phone: null, agreed: false }],
  );
});

test("bad bodies are refused before they touch anything", async (t) => {
  const w = await startWorld(t);
  for (const over of [
    { people: 0 }, { people: "2" }, { people: 1.5 }, { people: 9 }, { packageId: "nope" }, { method: "card" },
    { zaloPhone: "0912345678" }, { lang: "fr" }, { amountVnd: 1 },
  ]) {
    const res = await w.pos("POST", "/orders", orderRequest(over));
    assert.deepEqual([res.status, res.body.error.code], [400, "invalid_request"], JSON.stringify(over));
  }
  assert.equal((await w.staff("GET", "/orders?day=2026-13-01")).status, 400);
  assert.equal((await w.staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: -1 })).status, 400);
  assert.equal((await w.sql("SELECT 1 FROM orders")).length, 0);
});

test("request checks accept exactly the fields of the shared contracts", async () => {
  const { readFileSync } = await import("node:fs");
  const defs = (file: string) =>
    JSON.parse(readFileSync(new URL(`../../../../shared-contracts/schemas/${file}.schema.json`, import.meta.url), "utf8")).$defs;
  const pairs: [{ required: string[]; properties: object }, any][] = [
    [bodySchemas.createOrder, defs("pos").CreateOrderRequest],
    [bodySchemas.repeatOffer, defs("pos").RepeatOfferRequest],
    [bodySchemas.heartbeat, defs("pos").Heartbeat],
    [bodySchemas.note, defs("staff").NoteRequest],
    [bodySchemas.manualTicket, defs("staff").ManualTicketRequest],
    [bodySchemas.openShift, defs("staff").OpenShiftRequest],
    [bodySchemas.closeShift, defs("staff").CloseShiftRequest],
    [bodySchemas.cancelAddon, defs("staff").CancelAddonRequest],
    [bodySchemas.resolvePayment, defs("staff").ResolvePaymentRequest],
    [bodySchemas.tickItem, defs("staff").ChecklistTickRequest],
    [bodySchemas.skipItem, defs("staff").ChecklistSkipRequest],
    [bodySchemas.finishChecklist, defs("staff").ChecklistFinishRequest],
    [bodySchemas.createAddon, defs("addon").CreateAddonOrderRequest],
    [bodySchemas.redeemTicket, defs("booth").RedeemTicketRequest],
  ];
  for (const [mine, shared] of pairs) {
    assert.deepEqual(Object.keys(mine.properties).sort(), Object.keys(shared.properties).sort());
    assert.deepEqual([...mine.required].sort(), [...shared.required].sort());
  }
});

test("a device may only use its own routes, its own orders and its own shop", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  assert.equal((await w.pos("GET", `/orders/${order.id}`, undefined, "ipad-2")).status, 404);
  assert.equal((await w.pos("POST", `/orders/${order.id}/cash`, undefined, "ipad-2")).status, 404);
  const as = async (kind: string, shop: string) =>
    (await w.app.api.inject({ url: "/staff/orders", headers: { "x-device-id": "x", "x-device-kind": kind, "x-shop-id": shop } })).statusCode;
  assert.equal(await as("staff-pc", "DL01"), 200);
  assert.equal(await as("booth", "DL01"), 403);
  assert.equal(await as("staff-pc", "HN01"), 401);
});

test("the board hears about an iPad only when something changes, and when it goes quiet", async (t) => {
  const w = await startWorld(t, { deviceNames: { [POS]: "iPad cửa 1" } });
  const heard: any[] = [];
  w.app.ctx.live.addStaff({ send: (event, data) => event === "device" && heard.push(data) });
  const beat = async (screen: string) => {
    await w.pos("POST", "/device/heartbeat", { screen, lang: "vi", orderId: null, build: "b1", at: w.now().toISOString() });
    await w.advance(seconds(5));
  };
  await beat("idle");
  await beat("idle");
  await beat("idle");
  assert.equal(heard.length, 1);
  assertShape("staff.DeviceStatus", heard[0]);
  assert.equal(heard[0].name, "iPad cửa 1");
  await beat("package");
  assert.equal(heard.length, 2);
  await w.advance(seconds(15));
  await w.advance(seconds(15));
  assert.deepEqual(heard.map((d) => d.online), [true, true, false]);

  // Reset waits for an iPad that is offline and is done once it reports the waiting screen.
  await w.staff("POST", `/devices/${POS}/reset`);
  const pending = async () => (await w.staff("GET", "/devices")).body.devices[0].resetPending;
  await beat("package");
  assert.equal(await pending(), true);
  await beat("idle");
  assert.equal(await pending(), false);
});

test("an iPad nobody named leaves the list some time after its last sign of life", async (t) => {
  const w = await startWorld(t, { deviceNames: { "ipad-named": "iPad cửa 1" } });
  const beat = (id: string) =>
    w.app.api.inject({
      method: "POST",
      url: "/pos/device/heartbeat",
      headers: { "x-device-id": id, "x-device-kind": "pos-ipad", "x-shop-id": "DL01" },
      payload: { screen: "idle", lang: "vi", orderId: null, build: "b1", at: w.now().toISOString() },
    });
  const listed = async () => (await w.staff("GET", "/devices")).body.devices.map((d: any) => d.id);
  await beat("ipad-named");
  await beat("ipad-old");
  assert.deepEqual(await listed(), ["ipad-named", "ipad-old"]);
  await w.advance(minutes(10));
  assert.deepEqual(await listed(), ["ipad-named"]);
});

test("a copy of the database is saved after each shift, old ones are removed", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "payment-backup-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const w = await startWorld(t, { backup: { dir, keepDays: 14, pgDump: process.env.PG_DUMP ?? "pg_dump" } });
  const old = "payment-DL01-20261201T100000Z.dump";
  const longAgo = new Date(w.now().getTime() - 15 * 24 * 60 * 60 * 1000);
  for (const name of [old, "not-ours.dump"]) {
    await writeFile(path.join(dir, name), "x");
    await utimes(path.join(dir, name), longAgo, longAgo);
  }
  await openShift(w);
  await w.staff("POST", "/shift/close", { countedAmountVnd: 500_000, note: null });
  await w.app.backup.idle();
  assert.deepEqual((await readdir(dir)).sort(), ["not-ours.dump", "payment-DL01-20261222T070000Z.dump"], w.log.join(""));
});

test("a backup that fails does not stop the shift from closing", async (t) => {
  const w = await startWorld(t, { backup: { dir: path.join(tmpdir(), "payment-none"), pgDump: "/no/such/pg_dump" } });
  t.after(() => rm(path.join(tmpdir(), "payment-none"), { recursive: true, force: true }));
  await openShift(w);
  assert.equal((await w.staff("POST", "/shift/close", { countedAmountVnd: 500_000, note: null })).status, 200);
  await w.app.backup.idle();
  assert.match(w.log.join(""), /backup failed/);
});

test("database files run once, in order, and may not change afterwards", async (t) => {
  const db = await freshDatabase();
  const dir = await mkdtemp(path.join(tmpdir(), "payment-sql-"));
  const pool = createPool(db.url);
  t.after(async () => {
    await pool.end();
    await db.drop();
    await rm(dir, { recursive: true, force: true });
  });
  await writeFile(path.join(dir, "0001_a.sql"), "CREATE TABLE a (n integer);");
  // Two copies of the service starting together must not both run the file.
  const runs = await Promise.all([migrate(pool, dir), migrate(pool, dir)]);
  assert.deepEqual(runs.flat(), ["0001_a.sql"]);
  await writeFile(path.join(dir, "0002_b.sql"), "CREATE TABLE b (n integer); SELECT broken;");
  await assert.rejects(migrate(pool, dir), /broken/);
  assert.equal((await pool.query("SELECT to_regclass('b') AS b")).rows[0].b, null);
  await writeFile(path.join(dir, "0002_b.sql"), "CREATE TABLE b (n integer);");
  assert.deepEqual(await migrate(pool, dir), ["0002_b.sql"]);
  await writeFile(path.join(dir, "0001_a.sql"), "CREATE TABLE a (n text);");
  await assert.rejects(migrate(pool, dir), /changed after it was applied/);
});
