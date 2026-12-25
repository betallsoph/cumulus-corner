import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { createApp } from "../src/app.ts";
import { makeSettings, type SettingsPatch } from "../src/settings.ts";
import { atClock, minutes, seconds, workingDay } from "../src/time.ts";
import { fakePayos, fakeSepay } from "./fake-providers.ts";
import {
  assertShape, BOOTH_1, BOOTH_2, buy, buyTicket, freshDatabase, openShift, orderRequest, POS, startWorld, type World,
} from "./helpers.ts";

/** The other services and the internet, as far as the checklists look at them. */
async function neighbours(t: TestContext) {
  const answers: Record<string, unknown> = {};
  /** Paths that are gone (the connection breaks) or hang (no answer ever). */
  const gone = new Set<string>();
  const hanging = new Set<string>();
  const asked: string[] = [];
  const server = createServer((req, res) => {
    const { pathname } = new URL(req.url!, "http://x");
    asked.push(req.url!);
    if (gone.has(pathname)) return void req.socket.destroy();
    if (hanging.has(pathname)) return;
    if (pathname === "/204") return void res.writeHead(204).end();
    if (pathname.startsWith("/staff/") && (req.headers["x-shop-id"] !== "DL01" || req.headers["x-device-kind"] !== "staff-pc")) {
      return void res.writeHead(401).end();
    }
    res.writeHead(pathname in answers ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(answers[pathname]));
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const shop = {
    base, gone, hanging, asked,
    printers(...rows: object[]) {
      answers["/staff/printers"] = {
        printers: rows.map((over, i) => ({
          id: `may-${i + 1}`, name: `Máy in ${i + 1}`, state: "idle", reasons: [], sheetsLeft: 18, trayCapacity: 20,
          paperLow: false, inks: [], waitingJobs: 0, ...over,
        })),
      };
    },
    jobs: (...states: string[]) => void (answers["/staff/jobs"] = { jobs: states.map((state) => ({ state })) }),
    outbox: (over: object = {}) =>
      void (answers["/shop/outbox"] = {
        cloud: "reachable", lastCloudAnswerAt: "2026-12-22T06:59:00.000Z", waiting: 0, failed: 0, receiving: 0, booths: [], ...over,
      }),
  };
  shop.printers({});
  shop.jobs();
  shop.outbox();
  return shop;
}
type Shop = Awaited<ReturnType<typeof neighbours>>;

/** The first shop: one Mac, one booth, one printer. */
const oneBooth = (shop: Shop, over: SettingsPatch = {}): SettingsPatch => ({
  boothDevices: { [BOOTH_1]: 1 },
  services: { print: shop.base, media: shop.base },
  ...over,
  checklists: { internetUrls: [`${shop.base}/204`], minFreeDiskGb: 1, timeoutSeconds: 0.4, ...over.checklists },
});

type Kind = "opening" | "closing";
async function list(w: World, kind: Kind) {
  const res = await w.staff("GET", `/checklists/${kind}`);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assertShape("staff.Checklist", res.body);
  return res.body;
}
async function item(w: World, kind: Kind, key: string) {
  const one = (await list(w, kind)).items.find((i: any) => i.key === key);
  assert.ok(one, `no ${key} on the ${kind} list`);
  return one;
}
const shown = (i: any) => [i.state, i.reason, i.count];
async function change(w: World, kind: Kind, action: string, body?: unknown) {
  const res = await w.staff("POST", `/checklists/${kind}/${action}`, body);
  if (res.status === 200) assertShape("staff.Checklist", res.body);
  return res;
}
const code = (res: { status: number; body: any }) => [res.status, res.body?.error?.code];
async function tickAll(w: World, kind: Kind) {
  for (const i of (await list(w, kind)).items) {
    if (i.state === "todo") assert.equal((await change(w, kind, "tick", { key: i.key, done: true })).status, 200);
  }
}
/** An iPad on this screen, heard just now. */
const beat = (w: World, screen: string) =>
  w.pos("POST", "/device/heartbeat", { screen, lang: "vi", orderId: null, build: "b", at: w.now().toISOString() });

test("the first shop opens: the list follows its one booth and one printer, and is kept as it was", async (t) => {
  const shop = await neighbours(t);
  const w = await startWorld(t, oneBooth(shop, { deviceNames: { [POS]: "iPad cửa 1" } }));
  const heard: [string, any][] = [];
  w.app.ctx.live.addStaff({ send: (event, data) => heard.push([event, data]) });
  await beat(w, "idle");

  const first = await list(w, "opening");
  assert.deepEqual(first.items.map((i: any) => i.key), [
    "database", "disk", "internet", "cloud", "bank", "photos_sent", "printer:may-1", `ipad:${POS}`, "drawer_open",
    "test_print:may-1", "test_shot:1",
  ]);
  assert.deepEqual(first.items.filter((i: any) => i.state !== "ok").map((i: any) => [i.key, i.state, i.skip]), [
    ["drawer_open", "problem", null], ["test_print:may-1", "todo", null], ["test_shot:1", "todo", null],
  ]);
  assert.deepEqual([first.day, first.ready, first.finishedAt], ["2026-12-22", false, null]);
  // Yesterday's photos are all that count in the morning.
  assert.ok(shop.asked.includes(`/shop/outbox?before=${encodeURIComponent("2026-12-21T21:00:00.000Z")}`));

  assert.deepEqual(code(await change(w, "opening", "tick", { key: "drawer_open", done: true })), [409, "invalid_state"]);
  assert.deepEqual(code(await change(w, "opening", "tick", { key: "test_print:may-9", done: true })), [404, "checklist_item_not_found"]);
  assert.deepEqual(code(await w.staff("GET", "/checklists/lunch")), [400, "invalid_request"]);
  const ticked = await change(w, "opening", "tick", { key: "test_shot:1", done: true });
  assert.deepEqual(ticked.body.items.find((i: any) => i.key === "test_shot:1").state, "ok");
  assert.equal((await change(w, "opening", "tick", { key: "test_shot:1", done: false })).body.items.at(-1).state, "todo");
  await tickAll(w, "opening");
  assert.deepEqual(code(await change(w, "opening", "finish", { staffName: "Lan" })), [409, "checklist_not_ready"]);

  // The count of the drawer is the one of the shift, not a second one.
  await openShift(w);
  assert.equal((await list(w, "opening")).ready, true);
  const done = await change(w, "opening", "finish", { staffName: " Lan " });
  assert.deepEqual([done.status, done.body.finishedBy, done.body.finishedAt], [200, "Lan", w.now().toISOString()]);
  assert.deepEqual(code(await change(w, "opening", "finish", { staffName: "Lan" })), [409, "invalid_state"]);
  assert.deepEqual(code(await change(w, "opening", "tick", { key: "test_shot:1", done: false })), [409, "invalid_state"]);

  await w.app.ctx.live.idle();
  const today = (await w.staff("GET", "/checklists")).body;
  assertShape("staff.ChecklistsToday", today);
  assert.deepEqual([today.opening.finishedBy, today.closing.finishedAt], ["Lan", null]);
  assert.deepEqual(heard.filter(([event]) => event === "checklists").at(-1)![1], today);

  // A finished list is a record: trouble later in the day does not change it, and it survives a restart.
  shop.gone.add("/staff/printers");
  await w.restart();
  const kept = await list(w, "opening");
  assert.deepEqual(kept, done.body);
  assert.deepEqual(kept.items.map((i: any) => i.key), first.items.map((i: any) => i.key));

  const again = await change(w, "opening", "restart");
  assert.deepEqual([again.body.finishedAt, again.body.items.at(-1).state], [null, "todo"]);
  assert.deepEqual(code(await change(w, "opening", "restart")), [409, "invalid_state"]);
  assert.equal((await w.staff("GET", "/checklists")).body.opening.finishedAt, null);
});

test("a service that is gone or hangs turns only its own items red, and quickly", async (t) => {
  const shop = await neighbours(t);
  const w = await startWorld(t, oneBooth(shop));
  shop.hanging.add("/staff/printers").add("/staff/jobs");
  shop.gone.add("/shop/outbox");
  const began = Date.now();
  const opening = await list(w, "opening");
  const closing = await list(w, "closing");
  assert.ok(Date.now() - began < 2_500, `took ${Date.now() - began} ms`);
  const red = (l: any) => l.items.filter((i: any) => i.reason === "no_answer").map((i: any) => i.key);
  assert.deepEqual(red(opening), ["cloud", "photos_sent", "printer"]);
  assert.deepEqual(red(closing), ["prints_waiting", "photos_sent"]);
  // Which printers there are is not known, so nothing asks for a test sheet yet.
  assert.ok(!opening.items.some((i: any) => i.check === "test_print"));

  shop.hanging.clear();
  shop.gone.clear();
  assert.deepEqual(red(await list(w, "opening")), []);
  assert.equal((await item(w, "opening", "test_print:may-1")).state, "todo");
});

test("even without its database the list answers and says so", async (t) => {
  const shop = await neighbours(t);
  const { url, drop } = await freshDatabase();
  const app = await createApp({
    settings: makeSettings(oneBooth(shop)), databaseUrl: url, autoSweep: false, fakeBankSecret: "x",
    log: (await import("pino")).pino({ level: "silent" }),
  });
  t.after(() => app.close());
  await drop();
  const headers = { "x-device-id": "staff-1", "x-shop-id": "DL01" };
  for (const [kind, red] of [
    ["opening", ["database", "bank", "ipad", "drawer_open"]],
    ["closing", ["ticket_sales", "booth_empty:1", "orders_waiting", "drawer_closed"]],
  ] as const) {
    const res = await app.api.inject({ url: `/staff/checklists/${kind}`, headers });
    assert.equal(res.statusCode, 200);
    assertShape("staff.Checklist", res.json());
    assert.deepEqual(res.json().items.filter((i: any) => i.state === "problem").map((i: any) => i.key), red);
  }
});

test("a database that takes the question and never answers does not hold the list up", async (t) => {
  const shop = await neighbours(t);
  const w = await startWorld(t, oneBooth(shop));
  const client = await w.app.ctx.pool.connect();
  try {
    await client.query("BEGIN; LOCK TABLE checklist_runs, orders IN ACCESS EXCLUSIVE MODE");
    const began = Date.now();
    const closing = await list(w, "closing");
    assert.ok(Date.now() - began < 2_500, `took ${Date.now() - began} ms`);
    assert.equal(closing.items.find((i: any) => i.key === "orders_waiting").reason, "no_answer");
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
  assert.equal((await item(w, "closing", "orders_waiting")).state, "ok");
});

test("without internet the shop opens anyway, under a name, and the manager hears it once", async (t) => {
  const shop = await neighbours(t);
  const payos = await fakePayos(t);
  const w = await startWorld(t, oneBooth(shop), [payos.provider]);
  await buy(w);
  shop.gone.add("/204");
  shop.outbox({ cloud: "unreachable", waiting: 3 });
  payos.state.trouble = "error";
  await openShift(w);
  await tickAll(w, "opening");
  const items = (await list(w, "opening")).items.filter((i: any) => i.state === "problem");
  assert.deepEqual(items.map((i: any) => [i.key, i.skip, i.count]), [
    ["internet", "cash_only", null], ["cloud", "send_later", null], ["bank", "cash_only", null], ["photos_sent", "send_later", 3],
  ]);
  assert.equal(items[2].at, w.now().toISOString(), "the last contact with the bank is told");

  assert.deepEqual(code(await change(w, "opening", "skip", { key: "internet", staffName: " ", note: null })), [400, "invalid_request"]);
  const press = () => change(w, "opening", "skip", { key: "internet", staffName: "Minh", note: "nhà mạng đang sửa" });
  const [skipped] = await Promise.all([press(), press()]);
  assert.equal(skipped!.body.ready, true);
  assert.deepEqual(
    skipped!.body.items.filter((i: any) => i.state === "skipped").map((i: any) => [i.key, i.skip, i.mark.staffName]),
    [["internet", "cash_only", "Minh"], ["cloud", "send_later", "Minh"], ["bank", "cash_only", "Minh"], ["photos_sent", "send_later", "Minh"]],
  );
  const { alerts } = (await w.staff("GET", "/alerts")).body;
  assertShape("staff.DiscrepancyAlertList", { alerts });
  assert.equal(alerts.length, 1);
  const { type, checklist, check, reason, staffName, note, recipients } = alerts[0];
  assert.deepEqual([type, checklist, check, reason, staffName, note], [
    "checklist_skip", "opening", "internet", "cash_only", "Minh", "nhà mạng đang sửa",
  ]);
  assert.deepEqual(recipients, w.app.ctx.settings.reportRecipients);

  // Back again: nobody has to press anything, and what the internet hid shows its own state.
  shop.gone.clear();
  payos.state.trouble = "none";
  const after = await list(w, "opening");
  assert.deepEqual(after.items.filter((i: any) => i.state !== "ok").map((i: any) => [i.key, i.state]), [
    ["cloud", "problem"], ["photos_sent", "problem"],
  ]);
  shop.gone.add("/204");
  await w.advance(seconds(31));
  assert.equal((await change(w, "opening", "finish", { staffName: "Minh" })).status, 200);
  assert.equal((await list(w, "opening")).items.find((i: any) => i.key === "bank").state, "ok");
});

test("one broken booth or printer does not stop the others, but the last one has to work", async (t) => {
  const shop = await neighbours(t);
  shop.printers({}, { state: "offline", reasons: ["printer_offline"] });
  const w = await startWorld(t, { ...oneBooth(shop, { deviceNames: { [POS]: "iPad cửa 1" } }), boothDevices: { [BOOTH_1]: 1, [BOOTH_2]: 2 } });
  await openShift(w);
  const skip = (key: string) => change(w, "opening", "skip", { key, staffName: "Lan", note: null });

  assert.deepEqual(shown(await item(w, "opening", "printer:may-2")), ["problem", "printer_offline", 18]);
  assert.equal((await skip("printer:may-2")).status, 200);
  const keys = (await list(w, "opening")).items.map((i: any) => i.key);
  assert.ok(keys.includes("test_print:may-1") && !keys.includes("test_print:may-2"));
  assert.deepEqual(code(await skip("test_print:may-1")), [409, "invalid_state"]);

  assert.equal((await skip("test_shot:2")).status, 200);
  assert.deepEqual(code(await skip("test_shot:1")), [409, "invalid_state"]);
  // An iPad that is off: tickets are sold by hand at the counter.
  assert.equal((await skip(`ipad:${POS}`)).status, 200);
  await tickAll(w, "opening");
  const done = await change(w, "opening", "finish", { staffName: "Lan" });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  const { alerts } = (await w.staff("GET", "/alerts")).body;
  assert.deepEqual(alerts.map((a: any) => [a.check, a.subject, a.reason]), [
    ["printer", "Máy in 2", "out_of_use"], ["test_shot", "2", "out_of_use"], ["ipad", "iPad cửa 1", "out_of_use"],
  ]);
});

test("printers say what is wrong with them", async (t) => {
  const shop = await neighbours(t);
  shop.printers({ state: "stopped", reasons: ["paper_jam"] }, { sheetsLeft: 2, paperLow: true }, { state: "printing" });
  const w = await startWorld(t, oneBooth(shop, { checklists: { minFreeDiskGb: 1e9 } }));
  assert.deepEqual(
    (await list(w, "opening")).items.filter((i: any) => i.check === "printer").map((i: any) => [i.subject, ...shown(i)]),
    [["Máy in 1", "problem", "printer_stopped", 18], ["Máy in 2", "problem", "paper_low", 2], ["Máy in 3", "ok", null, 18]],
  );
  assert.deepEqual(shown(await item(w, "opening", "disk")).slice(0, 2), ["problem", "low_disk"]);
  shop.printers();
  assert.deepEqual(shown(await item(w, "opening", "printer")), ["off", "not_connected", null]);
});

test("the shop closes when the customers are out, the money is counted and the photos are up", async (t) => {
  const shop = await neighbours(t);
  const w = await startWorld(t, oneBooth(shop));
  const state = async (key: string) => shown(await item(w, "closing", key));
  assert.deepEqual(await state("drawer_closed"), ["problem", "shift_not_counted", null]);
  await openShift(w);
  const { pin } = await buyTicket(w);
  const order = (await w.pos("POST", "/orders", orderRequest({ method: "cash" }))).body;
  await beat(w, "payment");
  assert.deepEqual((await list(w, "closing")).items.map((i: any) => i.key), [
    "ticket_sales", "booth_empty:1", "orders_waiting", "prints_waiting", "photos_sent", "drawer_closed", "clean_booth:1", "switch_off",
  ]);
  assert.deepEqual(await state("ticket_sales"), ["waiting", "customer_buying", 1]);
  assert.deepEqual(await state("orders_waiting"), ["waiting", "orders_waiting", 1]);
  await w.staff("POST", `/orders/${order.id}/cancel`, { note: "khách về" });
  await beat(w, "idle");
  assert.deepEqual([(await state("ticket_sales"))[0], (await state("orders_waiting"))[0]], ["ok", "ok"]);

  const session = (await w.booth("POST", "/tickets/redeem", { code: pin })).body;
  shop.outbox({ booths: [{ boothNumber: 1, sessionId: "ses_before", completedAt: w.now().toISOString() }] });
  const inside = await item(w, "closing", "booth_empty:1");
  assert.deepEqual([...shown(inside), inside.at, inside.skip], ["waiting", "customer_in_booth", null, session.startedAt, null]);
  // The booth hands its files over at the last screen: that is when the customers are done.
  shop.outbox({ booths: [{ boothNumber: 1, sessionId: session.sessionId, completedAt: w.now().toISOString() }] });
  assert.equal((await state("booth_empty:1"))[0], "ok");
  // Without that word the time of the package decides: 12 minutes, and 15 more for slow customers.
  shop.gone.add("/shop/outbox");
  await w.advance(minutes(26));
  assert.equal((await state("booth_empty:1"))[0], "waiting");
  await w.advance(minutes(1));
  assert.equal((await state("booth_empty:1"))[0], "ok");
  shop.gone.clear();

  shop.jobs("done", "printing", "waiting", "cancelled");
  assert.deepEqual(await state("prints_waiting"), ["waiting", "prints_waiting", 2]);
  shop.jobs("done", "waiting", "stuck");
  assert.deepEqual(await state("prints_waiting"), ["problem", "print_stuck", 1]);
  shop.jobs("done");

  shop.outbox({ receiving: 1 });
  assert.deepEqual(await state("photos_sent"), ["waiting", "booth_sending", 1]);
  shop.outbox({ waiting: 4 });
  assert.deepEqual(await state("photos_sent"), ["waiting", "photos_waiting", 4]);
  shop.outbox({ waiting: 4, failed: 1 });
  assert.deepEqual(await state("photos_sent"), ["problem", "photos_failed", 1]);
  shop.outbox({ waiting: 4, cloud: "unreachable" });
  assert.deepEqual(await state("photos_sent"), ["problem", "photos_waiting", 4]);
  shop.outbox({ waiting: 4, cloud: "not_connected" });
  assert.deepEqual(await state("photos_sent"), ["off", "not_connected", 4]);
  shop.outbox({ waiting: 4, cloud: "unreachable" });

  assert.deepEqual(await state("drawer_closed"), ["problem", "shift_still_open", null]);
  await w.staff("POST", "/shift/close", { countedAmountVnd: 500_000, note: null });
  await tickAll(w, "closing");
  assert.deepEqual(code(await change(w, "closing", "skip", { key: "switch_off", staffName: "Lan", note: null })), [409, "invalid_state"]);
  assert.equal((await item(w, "closing", "photos_sent")).skip, "tomorrow");
  await change(w, "closing", "skip", { key: "photos_sent", staffName: "Lan", note: null });
  const done = await change(w, "closing", "finish", { staffName: "Lan" });
  assert.deepEqual([done.status, done.body.finishedBy], [200, "Lan"]);
  const rows = await w.sql("SELECT key, state, staff_name, skip_reason FROM checklist_items WHERE state = 'skipped'");
  assert.deepEqual(rows, [{ key: "photos_sent", state: "skipped", staff_name: "Lan", skip_reason: "tomorrow" }]);
});

test("a skip can be taken back, and a list left open overnight does not leak into the next day", async (t) => {
  const shop = await neighbours(t);
  shop.outbox({ waiting: 2 });
  const w = await startWorld(t, oneBooth(shop));
  await openShift(w);
  await change(w, "closing", "skip", { key: "photos_sent", staffName: "Lan", note: null });
  const back = await change(w, "closing", "tick", { key: "photos_sent", done: false });
  assert.deepEqual(back.body.items.find((i: any) => i.key === "photos_sent").state, "waiting");
  await change(w, "closing", "tick", { key: "switch_off", done: true });

  // 14:00 now. At 01:00 it is still the same evening, and counting then still closes today's shift.
  await w.advance(minutes(11 * 60));
  assert.equal((await item(w, "closing", "switch_off")).state, "ok");
  await w.staff("POST", "/shift/close", { countedAmountVnd: 500_000, note: null });
  assert.equal((await item(w, "closing", "drawer_closed")).state, "ok");
  assert.equal((await w.staff("GET", "/checklists")).body.day, "2026-12-22");
  await w.advance(minutes(4 * 60));
  const next = await list(w, "closing");
  assert.deepEqual([next.day, next.items.at(-1).state], ["2026-12-23", "todo"]);
  assert.equal((await item(w, "closing", "drawer_closed")).reason, "shift_not_counted");
  // A shift nobody closed last night is told in the morning.
  await openShift(w);
  await w.advance(minutes(24 * 60));
  assert.equal((await item(w, "opening", "drawer_open")).reason, "shift_left_open");
});

test("the way to the bank: not connected, never used, answering, and away", async (t) => {
  const shop = await neighbours(t);
  const bank = async (w: World) => shown(await item(w, "opening", "bank")).slice(0, 2);
  assert.deepEqual(await bank(await startWorld(t, oneBooth(shop), [])), ["off", "not_connected"]);

  const payos = await fakePayos(t);
  const w = await startWorld(t, oneBooth(shop), [payos.provider]);
  assert.deepEqual(await bank(w), ["off", "never_used"]);
  await buy(w);
  assert.deepEqual(await bank(w), ["ok", null]);
  const { asked } = payos.state;
  await list(w, "opening");
  assert.equal(payos.state.asked, asked, "an open list does not ask the bank again and again");
  payos.state.trouble = "silent";
  await w.advance(seconds(31));
  assert.deepEqual(await bank(w), ["problem", "no_answer"]);

  // SePay is asked too, and one of the two is enough.
  const sepay = await fakeSepay(t);
  assert.deepEqual(await bank(await startWorld(t, oneBooth(shop), [payos.provider, sepay.provider])), ["ok", null]);
});

test("opening and closing times are settings of the shop", async (t) => {
  const w = await startWorld(t, { checklists: { opensAt: "10:00", closesAt: "00:30", closingMinutesBefore: 20 } });
  const today = (await w.staff("GET", "/checklists")).body;
  assertShape("staff.ChecklistsToday", today);
  assert.deepEqual(
    [today.opensAt, today.closingDueAt, today.closesAt],
    ["2026-12-22T03:00:00.000Z", "2026-12-22T17:10:00.000Z", "2026-12-22T17:30:00.000Z"],
  );
  const usual = makeSettings().checklists;
  assert.equal(atClock(usual.newDayAt, "2026-12-22", usual.closesAt).toISOString(), "2026-12-22T14:00:00.000Z");
  assert.equal(workingDay("04:00", new Date("2026-12-22T20:59:59Z")).day, "2026-12-22");
  assert.equal(workingDay("04:00", new Date("2026-12-22T21:00:00Z")).day, "2026-12-23");
  for (const bad of [
    { checklists: { closesAt: "9pm" } }, { checklists: { opensAt: "24:00" } }, { checklists: { timeoutSeconds: 0 } },
    { checklists: { internetUrls: [] } }, { services: { print: "127.0.0.1:7004/" } },
  ]) assert.throws(() => makeSettings(bad), /settings: (checklists|services)\./);
});
