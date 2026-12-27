/**
 * What the pages and the booth rely on, checked over real HTTP. The same file runs against the real
 * service (default) and against the fake payment server, so the two cannot drift apart:
 *
 *   CONTRACT_BASE_URL=http://127.0.0.1:7001 npm run test:fake
 *
 * The fake server must have booth devices "booth-a" and "booth-b" as booths 1 and 2 in its settings.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createApp, type App } from "../src/app.ts";
import { FAKE_SIGNATURE_HEADER, signFake } from "../src/providers/fake.ts";
import { makeSettings } from "../src/settings.ts";
import { assertShape, BOOTH_1, BOOTH_2, FAKE_SECRET, freshDatabase, orderRequest, POS, STAFF } from "./helpers.ts";

let base = process.env.CONTRACT_BASE_URL ?? "";
let app: App | undefined;
let drop: (() => Promise<void>) | undefined;
/** Stands in for the internet, which the opening checklist asks. */
const internet = createServer((_req, res) => res.writeHead(204).end());

before(async () => {
  if (base) return;
  const db = await freshDatabase();
  drop = db.drop;
  const { pino } = await import("pino");
  await new Promise<void>((ready) => internet.listen(0, "127.0.0.1", ready));
  app = await createApp({
    settings: makeSettings({
      boothDevices: { [BOOTH_1]: 1, [BOOTH_2]: 2 },
      services: { print: null, media: null },
      checklists: { internetUrls: [`http://127.0.0.1:${(internet.address() as AddressInfo).port}/`], minFreeDiskGb: 1 },
    }),
    databaseUrl: db.url,
    log: pino({ level: "silent" }),
    fakeBankSecret: FAKE_SECRET,
  });
  base = await app.api.listen({ host: "127.0.0.1", port: 0 });
});
after(async () => {
  await app?.close();
  internet.closeAllConnections();
  internet.close();
  await drop?.();
});

const headers = (device: string) => ({ "x-device-id": device, "x-shop-id": "DL01" });

async function call(device: string, method: string, url: string, body?: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(base + url, {
    method,
    headers: { ...headers(device), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const pos = (method: string, url: string, body?: unknown) => call(POS, method, `/pos${url}`, body);
const staff = (method: string, url: string, body?: unknown) => call(STAFF, method, `/staff${url}`, body);
const booth = (method: string, url: string, body?: unknown, device = BOOTH_1) => call(device, method, `/booth${url}`, body);

async function expectError(reply: Promise<{ status: number; body: any }>, status: number, code: string) {
  const res = await reply;
  assert.deepEqual([res.status, res.body?.error?.code], [status, code]);
  assertShape("pos.ErrorBody", res.body);
}

/** Collects live events until `stop`. */
async function listen(device: string, url: string) {
  const abort = new AbortController();
  const res = await fetch(base + url, { headers: headers(device), signal: abort.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /^text\/event-stream/);
  const events: { event: string; data: any }[] = [];
  const reading = (async () => {
    let rest = "";
    const decoder = new TextDecoder();
    for await (const chunk of res.body!) {
      rest += decoder.decode(chunk, { stream: true });
      const parts = rest.split("\n\n");
      rest = parts.pop()!;
      for (const part of parts) {
        const event = /^event: (.*)$/m.exec(part)?.[1];
        const data = /^data: (.*)$/m.exec(part)?.[1];
        if (event && data) events.push({ event, data: JSON.parse(data) });
      }
    }
  })().catch(() => {});
  return {
    async wait(event: string, match: (data: any) => boolean = () => true, waitMs = 5_000) {
      const until = Date.now() + waitMs;
      while (Date.now() < until) {
        const hit = events.find((e) => e.event === event && match(e.data));
        if (hit) return hit.data;
        await new Promise((r) => setTimeout(r, 20));
      }
      throw new Error(`no "${event}" event; got ${events.map((e) => e.event).join(", ")}`);
    },
    async stop() {
      abort.abort();
      await reading;
    },
  };
}

/** The money comes in. The fake server pays its own transfers after a few seconds. */
async function transfer(order: { code: string; amountVnd: number }) {
  if (!app) return;
  const payload = JSON.stringify({
    transactions: [{ id: `T-${order.code}`, amountVnd: order.amountVnd, note: order.code, at: new Date().toISOString() }],
  });
  const res = await app.webhooks.inject({
    method: "POST",
    url: "/webhooks/fake",
    headers: { "content-type": "application/json", [FAKE_SIGNATURE_HEADER]: signFake(FAKE_SECRET, payload) },
    payload,
  });
  assert.equal(res.statusCode, 200);
}

test("health, catalog and status", async () => {
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
  assertShape("package.Catalog", (await pos("GET", "/catalog")).body);
  assertShape("pos.PosStatus", (await pos("GET", "/status")).body);
  assertShape("package.Catalog", (await staff("GET", "/catalog")).body);
  assertShape("staff.StaffStatus", (await staff("GET", "/status")).body);
  assertShape("addon.AddonCatalog", (await booth("GET", "/catalog")).body);
});

test("calls that did not come through the gateway are refused", async () => {
  for (const path of ["/pos/status", "/staff/status", "/booth/catalog", "/staff/events"]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 401, path);
    assert.equal(((await res.json()) as any).error.code, "unauthorized_device");
  }
  await expectError(pos("GET", "/nothing"), 404, "route_not_found");
  await expectError(call("stranger", "GET", "/booth/catalog"), 403, "unknown_booth");
});

test("cash order from the iPad to the closed drawer", async () => {
  const board = await listen(STAFF, "/staff/events");
  const ipad = await listen(POS, "/pos/events");
  assertShape("staff.StaffStatus", await board.wait("status"));
  assertShape("staff.ShiftState", await board.wait("shift"));
  assertShape("pos.PosStatus", await ipad.wait("status"));

  const created = await pos("POST", "/orders", orderRequest());
  assert.equal(created.status, 201);
  assertShape("pos.Order", created.body);
  assert.deepEqual([created.body.status, created.body.method, created.body.ticket], ["awaiting_payment", "bank", null]);
  const { id, code } = created.body;
  assert.deepEqual((await pos("GET", `/orders/${id}`)).body.id, id);
  await expectError(pos("GET", "/orders/nope"), 404, "order_not_found");
  await expectError(pos("POST", "/orders", orderRequest({ packageId: "nope" })), 400, "invalid_request");

  const cash = await pos("POST", `/orders/${id}/cash`);
  assertShape("pos.Order", cash.body);
  assert.equal(cash.body.status, "awaiting_cash");
  const waiting = await board.wait("order", (o) => o.id === id && o.needsAction);
  assertShape("staff.StaffOrder", waiting);
  assert.deepEqual([waiting.code, waiting.needsActionReason, waiting.source], [code, "awaiting_cash", "ipad"]);

  await expectError(staff("POST", `/orders/${id}/confirm-cash`), 409, "no_open_shift");
  await expectError(staff("POST", "/shift/open", { staffName: " ", openingAmountVnd: 0 }), 400, "invalid_request");
  const shift = await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 500_000 });
  assert.equal(shift.status, 201);
  assertShape("staff.Shift", shift.body);
  await expectError(staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 0 }), 409, "shift_already_open");

  const paid = await staff("POST", `/orders/${id}/confirm-cash`);
  assert.equal(paid.status, 200);
  assertShape("staff.OrderHandoverResponse", paid.body);
  assert.deepEqual([paid.body.handover.code, paid.body.order.status], [code, "paid"]);
  await expectError(staff("POST", `/orders/${id}/confirm-cash`), 409, "invalid_state");
  const done = await ipad.wait("order", (o) => o.id === id && o.ticket);
  assertShape("pos.Order", done);
  assert.equal(done.ticket.pin, paid.body.handover.pin);

  const revealed = await staff("POST", `/orders/${id}/reveal-pin`);
  assertShape("staff.Handover", revealed.body);
  assert.equal(revealed.body.pin, paid.body.handover.pin);
  await expectError(staff("POST", `/orders/${id}/cancel`, { note: "x" }), 409, "invalid_state");
  await expectError(staff("POST", `/orders/${id}/issue-ticket`, { note: "x" }), 409, "invalid_state");
  await expectError(staff("POST", `/orders/${id}/resolve`, { note: "x" }), 409, "invalid_state");

  const manual = await staff("POST", "/tickets", { packageId: "cap-doi", people: 2, note: null });
  assert.equal(manual.status, 201);
  assertShape("staff.ManualTicketResponse", manual.body);
  assert.deepEqual([manual.body.order.method, manual.body.order.payments], ["cash", []]);
  assertShape("staff.Handover", manual.body.handover);
  await expectError(staff("POST", "/tickets", { packageId: "nope", people: 2, note: null }), 400, "invalid_request");

  const list = (await staff("GET", "/orders")).body;
  assertShape("staff.StaffOrderList", list);
  assert.ok(list.orders.some((o: any) => o.id === id));
  assert.ok(!JSON.stringify(list).includes('"pin"'));

  const state = (await staff("GET", "/shift")).body;
  assertShape("staff.ShiftState", state);
  assert.equal(state.shift.expectedAmountVnd, 500_000 + 39_000 + 79_000);
  const closed = await staff("POST", "/shift/close", { countedAmountVnd: 598_000, note: null });
  assert.equal(closed.status, 200);
  assertShape("staff.ShiftCloseResult", closed.body);
  assert.deepEqual([closed.body.level, closed.body.differenceVnd], ["alert", -20_000]);
  assertShape("staff.DiscrepancyAlert", await board.wait("alert"));
  await expectError(staff("POST", "/shift/close", { countedAmountVnd: 0, note: null }), 409, "no_open_shift");
  assertShape("staff.ShiftList", (await staff("GET", "/shifts")).body);
  assertShape("staff.DiscrepancyAlertList", (await staff("GET", "/alerts")).body);
  await board.stop();
  await ipad.stop();
});

test("staff cancel an order, the customer leaves another", async () => {
  const { id } = (await pos("POST", "/orders", orderRequest({ method: "cash" }))).body;
  await expectError(staff("POST", `/orders/${id}/cancel`, { note: "" }), 400, "invalid_request");
  const cancelled = await staff("POST", `/orders/${id}/cancel`, { note: "khách đổi ý" });
  assertShape("staff.StaffOrder", cancelled.body);
  assert.equal(cancelled.body.status, "cancelled");
  await expectError(staff("POST", `/orders/${id}/cancel`, { note: "nữa" }), 409, "invalid_state");
  const other = (await pos("POST", "/orders", orderRequest())).body;
  assert.equal((await pos("POST", `/orders/${other.id}/leave`)).status, 204);
  const renewed = await pos("POST", `/orders/${other.id}/renew`);
  assertShape("pos.Order", renewed.body);
  assert.equal(renewed.body.status, "awaiting_payment");
});

test("staff sell a ticket by transfer, without a shift", async () => {
  const sell = (over: object = {}) =>
    staff("POST", "/tickets", { packageId: "cap-doi", people: 2, note: "khách ở quầy", method: "bank", ...over });
  const board = await listen(STAFF, "/staff/events");
  await expectError(sell({ method: "cash" }), 409, "no_open_shift");
  await expectError(sell({ method: "card" }), 400, "invalid_request");
  await expectError(sell({ repeatCode: "12" }), 400, "invalid_request");
  await expectError(sell({ repeatCode: "000000" }), 404, "repeat_code_not_usable");
  await expectError(staff("POST", "/repeat-offers", { code: "000000" }), 404, "repeat_code_not_usable");

  const sold = await sell();
  assert.equal(sold.status, 201);
  assertShape("staff.ManualTicketResponse", sold.body);
  assert.equal(sold.body.handover, null);
  const { order } = sold.body;
  assert.deepEqual(
    [order.source, order.method, order.status, order.needsAction, order.history[0].note],
    ["manual", "bank", "awaiting_payment", false, "khách ở quầy"],
  );
  assert.match(order.bank.transferNote, new RegExp(order.code));
  await expectError(staff("POST", `/orders/${order.id}/reveal-pin`), 409, "invalid_state");
  const listed = (await staff("GET", "/orders")).body.orders.find((o: any) => o.id === order.id);
  assert.deepEqual(listed.bank, order.bank);

  const other = (await sell()).body.order;
  const cancelled = await staff("POST", `/orders/${other.id}/cancel`, { note: "khách đổi ý" });
  assertShape("staff.StaffOrder", cancelled.body);
  assert.deepEqual([cancelled.body.status, cancelled.body.bank], ["cancelled", null]);

  await transfer(order);
  const paid = await board.wait("order", (o) => o.id === order.id && o.ticket, 15_000);
  assertShape("staff.StaffOrder", paid);
  assert.deepEqual([paid.status, paid.bank, paid.payments[0].amountVnd], ["paid", null, 79_000]);
  assert.deepEqual(paid.history.map((h: any) => h.action), ["created", "payment", "ticket_issued"]);
  const revealed = await staff("POST", `/orders/${order.id}/reveal-pin`);
  assertShape("staff.Handover", revealed.body);

  // The code of a used ticket makes the next one cheaper, sold by hand too.
  assert.equal((await booth("POST", "/tickets/redeem", { code: revealed.body.pin })).status, 200);
  const offer = await staff("POST", "/repeat-offers", { code: revealed.body.pin });
  assertShape("pos.RepeatOffer", offer.body);
  const cheap = (await sell({ repeatCode: revealed.body.pin })).body.order;
  assert.deepEqual([cheap.amountVnd, cheap.discountVnd], [offer.body.prices["cap-doi"], 79_000 - cheap.amountVnd]);
  await staff("POST", `/orders/${cheap.id}/cancel`, { note: "khách đổi ý" });
  await board.stop();
});

test("add-on order from the booth", async () => {
  const board = await listen(STAFF, "/staff/events");
  const items = [{ id: "extra_print", quantity: 1 }];
  const created = await booth("POST", "/addons", { items });
  assert.equal(created.status, 201);
  assertShape("staff.AddonOrder", created.body);
  assert.deepEqual([created.body.boothNumber, created.body.totalVnd, created.body.status], [1, 15_000, "awaiting_cash"]);
  assertShape("staff.AddonOrder", await board.wait("addon", (a) => a.id === created.body.id));
  assertShape("staff.AddonOrder", (await booth("GET", `/addons/${created.body.id}`)).body);
  await expectError(booth("GET", "/addons/nope"), 404, "order_not_found");
  await expectError(booth("POST", "/addons", { items: [{ id: "extra_print", quantity: 99 }] }), 400, "invalid_request");

  await expectError(staff("POST", `/addons/${created.body.id}/confirm-cash`), 409, "no_open_shift");
  await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 598_000 });
  const paid = await staff("POST", `/addons/${created.body.id}/confirm-cash`);
  assertShape("staff.AddonOrder", paid.body);
  assert.deepEqual([paid.body.status, paid.body.printState], ["paid", "waiting_to_print"]);
  await expectError(staff("POST", `/addons/${created.body.id}/cancel`, { reason: "x" }), 409, "invalid_state");
  await expectError(staff("POST", `/addons/${created.body.id}/show-qr`), 409, "invalid_state");
  assertShape("staff.AddonOrderList", (await staff("GET", "/addons")).body);
  await staff("POST", "/shift/close", { countedAmountVnd: 613_000, note: null });
  await board.stop();
});

test("staff show a QR code for an add-on order", async () => {
  const items = [{ id: "extra_print", quantity: 2 }];
  const { id } = (await booth("POST", "/addons", { items })).body;
  const shown = await staff("POST", `/addons/${id}/show-qr`);
  assertShape("staff.AddonOrder", shown.body);
  assert.deepEqual([shown.status, shown.body.status, shown.body.paymentMethod], [200, "awaiting_payment", "qr"]);
  assert.ok(shown.body.bank.qrPayload);
  assert.deepEqual((await staff("POST", `/addons/${id}/show-qr`)).body.bank, shown.body.bank);
  const cancelled = await staff("POST", `/addons/${id}/cancel`, { reason: "khách đổi ý" });
  assertShape("staff.AddonOrder", cancelled.body);
  assert.deepEqual([cancelled.body.status, cancelled.body.bank], ["cancelled", null]);
  await expectError(staff("POST", "/addons/nope/show-qr"), 404, "order_not_found");
});

test("the booth starts a session and sells a few more shots", async () => {
  await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 613_000 });
  const order = (await staff("POST", "/tickets", { packageId: "nhom-ban", people: 4, note: null })).body;
  const { sessionId } = (await booth("POST", "/tickets/redeem", { code: order.handover.pin })).body;
  const items = [{ id: "reshoot_3", quantity: 1 }];
  const ask = (over: object = {}) => booth("POST", "/addons", { items, sessionId, ...over });
  await expectError(booth("POST", "/addons", { items }), 400, "invalid_request");
  await expectError(ask({ items: [{ id: "reshoot_3", quantity: 2 }] }), 400, "invalid_request");
  await expectError(ask({ items: [...items, { id: "reshoot_1", quantity: 1 }] }), 400, "invalid_request");
  await expectError(ask({ items: [...items, { id: "extra_print", quantity: 1 }] }), 400, "invalid_request");
  await expectError(ask({ sessionId: "nope" }), 404, "session_not_found");

  const first = await ask({ items: [{ id: "reshoot_1", quantity: 1 }] });
  assertShape("staff.AddonOrder", first.body);
  assert.deepEqual([first.status, first.body.totalVnd, first.body.status], [201, 15_000, "awaiting_cash"]);
  const second = await ask();
  assertShape("staff.AddonOrder", second.body);
  assert.deepEqual([second.body.status, second.body.totalVnd, second.body.sessionId], ["awaiting_cash", 20_000, sessionId]);
  assert.equal((await booth("GET", `/addons/${first.body.id}`)).body.status, "cancelled");

  const paid = await staff("POST", `/addons/${second.body.id}/confirm-cash`);
  assert.deepEqual([paid.body.status, paid.body.printState, paid.body.digitalUnlocked], ["paid", "none", false]);
  await expectError(ask(), 409, "invalid_state");

  // Changing their mind about extras leaves one order for the counter, next to what is paid.
  const print = await ask({ items: [{ id: "extra_print", quantity: 1 }] });
  assert.deepEqual([print.status, print.body.sessionId], [201, sessionId]);
  const more = await ask({ items: [{ id: "extra_print", quantity: 2 }] });
  assert.deepEqual([more.status, more.body.totalVnd], [201, 30_000]);
  const statusOf = async (id: string) => (await booth("GET", `/addons/${id}`)).body.status;
  assert.deepEqual([await statusOf(print.body.id), await statusOf(second.body.id)], ["cancelled", "paid"]);
  await staff("POST", "/shift/close", { countedAmountVnd: 732_000, note: null });
});

test("the booth trades a ticket code for a session, once", async () => {
  const shift = await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 613_000 });
  assert.equal(shift.status, 201);
  const { handover } = (await staff("POST", "/tickets", { packageId: "hoc-sinh", people: 3, note: null })).body;
  await expectError(booth("POST", "/tickets/redeem", { code: "12" }), 400, "invalid_request");
  const wrong = String((Number(handover.pin) + 1) % 1_000_000).padStart(6, "0");
  await expectError(booth("POST", "/tickets/redeem", { code: wrong }), 404, "ticket_not_usable");
  const first = await booth("POST", "/tickets/redeem", { code: handover.pin });
  assert.equal(first.status, 200);
  assertShape("booth.RedeemedTicket", first.body);
  assert.deepEqual([first.body.people, first.body.queueNumber], [3, handover.queueNumber]);
  // The same booth asking again right away gets the same session, not an error.
  assert.deepEqual((await booth("POST", "/tickets/redeem", { code: handover.pin })).body, first.body);
  await staff("POST", "/shift/close", { countedAmountVnd: 652_000, note: null });
});

test("customers pay for more photos at the counter and come back with their old code", async () => {
  await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 652_000 });
  const { handover } = (await staff("POST", "/tickets", { packageId: "hoc-sinh", people: 2, note: null })).body;
  const redeem = (device?: string) => booth("POST", "/tickets/redeem", { code: handover.pin }, device);
  const session = (await redeem()).body;
  assert.equal(session.resume, null);
  const order = async (id: string) =>
    (await booth("POST", "/addons", { items: [{ id, quantity: 1 }], sessionId: session.sessionId })).body;

  const first = await order("reshoot_1");
  await expectError(redeem(), 409, "reshoot_not_paid");
  await staff("POST", `/addons/${first.id}/cancel`, { reason: "Khách đổi ý" });
  assert.deepEqual((await redeem()).body, { ...session, resume: { reshootShots: 0 } });

  const second = await order("reshoot_3");
  await staff("POST", `/addons/${second.id}/confirm-cash`);
  await expectError(redeem(BOOTH_2), 409, "other_booth");
  const back = await redeem();
  assertShape("booth.RedeemedTicket", back.body);
  assert.deepEqual(back.body, { ...session, resume: { reshootShots: 3 } });
  assert.deepEqual((await redeem()).body, back.body);
  await staff("POST", "/shift/close", { countedAmountVnd: 711_000, note: null });
});

test("payments without an order", async () => {
  const list = await staff("GET", "/unmatched-payments");
  assert.equal(list.status, 200);
  assertShape("staff.UnmatchedPaymentList", list.body);
  await expectError(staff("POST", "/unmatched-payments/nope/resolve", { note: "x", orderCode: null }), 404, "payment_not_found");
});

test("iPad heartbeat and sending it back to the waiting screen", async () => {
  const board = await listen(STAFF, "/staff/events");
  const ipad = await listen(POS, "/pos/events");
  const beat = (screen: string) =>
    pos("POST", "/device/heartbeat", { screen, lang: "vi", orderId: null, build: "test", at: new Date().toISOString() });
  assert.equal((await beat("package")).status, 204);
  const seen = await board.wait("device", (d) => d.id === POS && d.screen === "package");
  assertShape("staff.DeviceStatus", seen);
  assert.equal(seen.online, true);
  assertShape("staff.DeviceStatusList", (await staff("GET", "/devices")).body);
  assert.equal((await staff("POST", `/devices/${POS}/reset`)).status, 204);
  assert.deepEqual(await ipad.wait("reset"), { reason: "staff" });
  await board.wait("device", (d) => d.id === POS && d.resetPending);
  await board.stop();
  await ipad.stop();
});

test("staff go through the opening list, and leave one broken booth out", async () => {
  const board = await listen(STAFF, "/staff/events");
  assertShape("staff.ChecklistsToday", await board.wait("checklists"));
  const today = (await staff("GET", "/checklists")).body;
  assertShape("staff.ChecklistsToday", today);
  assert.deepEqual([today.opening, today.closing], [{ finishedAt: null, finishedBy: null }, { finishedAt: null, finishedBy: null }]);
  assert.ok(today.opensAt < today.closingDueAt && today.closingDueAt < today.closesAt);
  await expectError(staff("GET", "/checklists/lunch"), 400, "invalid_request");

  const opening = (path: string, body?: unknown) => staff("POST", `/checklists/opening/${path}`, body);
  const list = (await staff("GET", "/checklists/opening")).body;
  assertShape("staff.Checklist", list);
  const item = (from: any, key: string) => from.items.find((i: any) => i.key === key);
  assert.deepEqual([item(list, "drawer_open").state, item(list, "drawer_open").reason], ["problem", "shift_not_open"]);
  assert.deepEqual([item(list, "test_shot:1").state, item(list, "test_shot:1").skip], ["todo", "out_of_use"]);

  await expectError(opening("tick", { key: "nothing", done: true }), 404, "checklist_item_not_found");
  await expectError(opening("tick", { key: "drawer_open", done: true }), 409, "invalid_state");
  await expectError(opening("tick", { key: "test_shot:1" }), 400, "invalid_request");
  await expectError(opening("skip", { key: "drawer_open", staffName: "Lan", note: null }), 409, "invalid_state");
  await expectError(opening("skip", { key: "test_shot:2", staffName: " ", note: null }), 400, "invalid_request");
  const skipped = await opening("skip", { key: "test_shot:2", staffName: "Lan", note: "camera hư" });
  assertShape("staff.Checklist", skipped.body);
  const { state, skip, mark } = item(skipped.body, "test_shot:2");
  assert.deepEqual([state, skip, mark.staffName, mark.note], ["skipped", "out_of_use", "Lan", "camera hư"]);
  await expectError(opening("skip", { key: "test_shot:1", staffName: "Lan", note: null }), 409, "invalid_state");
  const alert = await board.wait("alert", (a) => a.type === "checklist_skip");
  assertShape("staff.ChecklistSkipAlert", alert);
  assert.deepEqual([alert.checklist, alert.check, alert.subject, alert.reason], ["opening", "test_shot", "2", "out_of_use"]);
  assertShape("staff.DiscrepancyAlertList", (await staff("GET", "/alerts")).body);

  for (const i of skipped.body.items) {
    if (i.state === "todo") assertShape("staff.Checklist", (await opening("tick", { key: i.key, done: true })).body);
  }
  await expectError(opening("finish", { staffName: "Lan" }), 409, "checklist_not_ready");
  await expectError(opening("restart"), 409, "invalid_state");
  await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 652_000 });
  const done = await opening("finish", { staffName: "Lan" });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assertShape("staff.Checklist", done.body);
  assert.deepEqual([done.body.ready, done.body.finishedBy], [true, "Lan"]);
  await board.wait("checklists", (c) => c.opening.finishedBy === "Lan");
  await expectError(opening("finish", { staffName: "Lan" }), 409, "invalid_state");
  await expectError(opening("tick", { key: "test_shot:1", done: false }), 409, "invalid_state");
  const again = await opening("restart");
  assertShape("staff.Checklist", again.body);
  assert.deepEqual([again.body.finishedAt, item(again.body, "test_shot:2").state], [null, "todo"]);

  const closing = (await staff("GET", "/checklists/closing")).body;
  assertShape("staff.Checklist", closing);
  assert.equal(item(closing, "drawer_closed").reason, "shift_still_open");
  await staff("POST", "/shift/close", { countedAmountVnd: 652_000, note: null });
  assert.equal(item((await staff("GET", "/checklists/closing")).body, "drawer_closed").state, "ok");
  await board.stop();
});

test("staff open a used ticket again for another booth", async () => {
  await staff("POST", "/shift/open", { staffName: "Lan", openingAmountVnd: 652_000 });
  const { order, handover } = (await staff("POST", "/tickets", { packageId: "hoc-sinh", people: 2, note: null })).body;
  const reopen = (note: string) => staff("POST", `/orders/${order.id}/reopen-ticket`, { note });
  await expectError(reopen("chưa dùng"), 409, "invalid_state");
  const first = (await booth("POST", "/tickets/redeem", { code: handover.pin })).body;
  await expectError(reopen(""), 400, "invalid_request");
  const session = (device?: string) => booth("GET", `/sessions/${first.sessionId}`, undefined, device);
  assert.deepEqual((await session()).body, { sessionId: first.sessionId, reopenedAt: null });

  const again = await reopen("Buồng 1 hư");
  assert.equal(again.status, 200, JSON.stringify(again.body));
  assertShape("staff.OrderHandoverResponse", again.body);
  assert.notEqual(again.body.handover.pin, handover.pin);
  assert.equal(again.body.handover.queueNumber, handover.queueNumber);
  const { action, note, by } = again.body.order.history.at(-1);
  assert.deepEqual([action, note, by], ["ticket_reopened", "Buồng 1 hư", "Lan"]);
  assert.deepEqual([again.body.order.ticket.usedAt, again.body.order.ticket.usedByBooth], [null, null]);
  const old = await session();
  assertShape("booth.BoothSession", old.body);
  assert.notEqual(old.body.reopenedAt, null);
  await expectError(session(BOOTH_2), 404, "session_not_found");

  await expectError(booth("POST", "/tickets/redeem", { code: handover.pin }, BOOTH_2), 404, "ticket_not_usable");
  const second = await booth("POST", "/tickets/redeem", { code: again.body.handover.pin }, BOOTH_2);
  assertShape("booth.RedeemedTicket", second.body);
  assert.notEqual(second.body.sessionId, first.sessionId);
  await staff("POST", "/shift/close", { countedAmountVnd: 691_000, note: null });
  await expectError(reopen("đã đóng ca"), 409, "no_open_shift");
});
