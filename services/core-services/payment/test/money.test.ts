import assert from "node:assert/strict";
import { test } from "node:test";
import { codesInNote } from "../src/bank.ts";
import { FAKE_SIGNATURE_HEADER, signFake } from "../src/providers/fake.ts";
import { minutes } from "../src/time.ts";
import { assertShape, BOOTH_1, BOOTH_2, buy, buyTicket, HOC_SINH, openShift, staffOrder, startWorld } from "./helpers.ts";

test("order codes are found however the bank rewrites the note", () => {
  const ticket = (number: number) => [{ addon: false, number }];
  for (const note of [
    "DL1-417 Cumulus", "DL1 417 Cumulus", "dl1417cumulus", "MBVCB.123456.DL1-417 Cumulus.CT tu 0071",
    "NGUYEN VAN A chuyen tien DL1.417", "DL1-0417",
  ]) {
    assert.deepEqual(codesInNote("DL1", note), ticket(417), note);
  }
  assert.deepEqual(codesInNote("DL1", "DL1-M012 Cumulus"), [{ addon: true, number: 12 }]);
  assert.deepEqual(codesInNote("DL1", "DL1M12"), [{ addon: true, number: 12 }]);
  assert.deepEqual(codesInNote("DL1", "DL1-417 DL1 417"), ticket(417));
  assert.equal(codesInNote("DL1", "DL1-417 va DL1-418").length, 2);
  assert.deepEqual(codesInNote("DL1", "tien ve"), []);
});

test("right amount while the order is kept: paid and ticket at once", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  assert.equal(order.status, "awaiting_payment");
  assert.equal(order.amountVnd, HOC_SINH);
  assert.match(order.bank.qrPayload, /^000201010212.*5405390005802VN.*6304[0-9A-F]{4}$/);

  const res = await w.bank({ amountVnd: HOC_SINH, note: "MBVCB.99.DL1 001 Cumulus" });
  assert.deepEqual([res.status, res.body], [200, { received: 1, new: 1 }]);

  const paid = (await w.pos("GET", `/orders/${order.id}`)).body;
  assertShape("pos.Order", paid);
  assert.equal(paid.status, "paid");
  assert.equal(paid.ticket.queueNumber, "A001");
  const seen = await staffOrder(w, order.id);
  assert.equal(seen.needsAction, false);
  assert.deepEqual(seen.payments.map((p: any) => p.amountVnd), [HOC_SINH]);
  assert.deepEqual(seen.history.map((h: any) => h.action), ["created", "payment", "ticket_issued"]);
});

test("the QR code has expired but the order is still kept: ticket at once", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await w.advance(minutes(20));
  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  assert.equal((await staffOrder(w, order.id)).status, "paid");
});

test("money after the order is no longer kept: marked late, ticket at once", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await w.advance(minutes(31));
  assert.equal((await staffOrder(w, order.id)).status, "expired");

  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  const late = await staffOrder(w, order.id);
  assert.deepEqual([late.status, late.needsAction, late.needsActionReason], ["paid_late", false, null]);
  assert.deepEqual(late.history.map((h: any) => h.action).slice(-2), ["payment", "ticket_issued"]);

  // The iPad gets the code when the customer is still there, and staff can show it when not.
  const seen = (await w.pos("GET", `/orders/${order.id}`)).body;
  assertShape("pos.Order", seen);
  assert.match(seen.ticket.pin, /^\d{6}$/);
  assert.equal((await w.staff("POST", `/orders/${order.id}/issue-ticket`, { note: "lần nữa" })).status, 409);

  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  assert.equal((await staffOrder(w, order.id)).needsActionReason, "duplicate");
});

test("paid in time but reported late: the time the customer paid counts", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await w.advance(minutes(33));
  await w.bank({ amountVnd: HOC_SINH, note: order.code, minutesAgo: 5 });
  assert.equal((await staffOrder(w, order.id)).status, "paid");
});

test("wrong amount goes to staff, more or less", async (t) => {
  const w = await startWorld(t);
  for (const amountVnd of [HOC_SINH - 1, HOC_SINH + 1000]) {
    const order = await buy(w);
    await w.bank({ amountVnd, note: order.code });
    const seen = await staffOrder(w, order.id);
    assert.deepEqual([seen.status, seen.needsActionReason, seen.ticket], ["wrong_amount", "wrong_amount", null]);
    // A second transfer is shown next to the first one; staff still decide.
    await w.bank({ amountVnd: 1, note: order.code });
    const both = await staffOrder(w, order.id);
    assert.deepEqual([both.status, both.payments.length], ["wrong_amount", 2]);
  }
});

test("money for an order that already has a ticket is a duplicate and the ticket stays", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  await w.bank({ amountVnd: HOC_SINH, note: ticket.code });
  const seen = await staffOrder(w, ticket.id);
  assert.deepEqual([seen.status, seen.needsActionReason, seen.payments.length], ["duplicate", "duplicate", 2]);
  assert.equal((await w.pos("GET", `/orders/${ticket.id}`)).body.ticket.pin, ticket.pin);

  const done = await w.staff("POST", `/orders/${ticket.id}/resolve`, { note: "đã trả lại 39k" });
  assert.equal(done.body.needsAction, false);
  assert.equal((await w.staff("POST", `/orders/${ticket.id}/resolve`, { note: "nữa" })).status, 409);
  assert.equal((await w.booth("POST", "/tickets/redeem", { code: ticket.pin })).status, 200);
});

test("customer chose cash but the transfer arrives first: paid by bank, not in the drawer", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const order = await buy(w);
  const cash = await w.pos("POST", `/orders/${order.id}/cash`);
  assertShape("pos.Order", cash.body);
  assert.equal(cash.body.status, "awaiting_cash");
  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  const seen = await staffOrder(w, order.id);
  assert.deepEqual([seen.status, seen.method, seen.needsAction], ["paid", "bank", false]);
  assert.equal((await w.staff("POST", `/orders/${order.id}/confirm-cash`)).body.error.code, "invalid_state");
  assert.equal((await w.staff("GET", "/shift")).body.cashCollectedVnd, 0);
});

test("money that comes the next day waits for staff", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await w.advance(minutes(24 * 60));
  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  const late = await staffOrder(w, order.id);
  assert.deepEqual([late.status, late.needsActionReason, late.ticket], ["paid_late", "late_no_ticket", null]);
});

test("money for a cancelled order still reaches staff", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await w.staff("POST", `/orders/${order.id}/cancel`, { note: "khách đổi ý" });
  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  const paid = await staffOrder(w, order.id);
  assert.deepEqual([paid.status, paid.needsActionReason, paid.ticket], ["paid_late", "late_no_ticket", null]);

  assert.equal((await w.staff("POST", `/orders/${order.id}/issue-ticket`, { note: " " })).status, 400);
  const issued = await w.staff("POST", `/orders/${order.id}/issue-ticket`, { note: "khách còn ở tiệm" });
  assertShape("staff.OrderHandoverResponse", issued.body);
  assert.equal(issued.body.order.needsAction, false);
  assert.equal((await w.staff("POST", `/orders/${order.id}/issue-ticket`, { note: "lần nữa" })).status, 409);
});

test("the same report three times, also at the same moment, counts once", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  const report = { ref: "FT1", amountVnd: HOC_SINH, note: order.code };
  const replies = await Promise.all([w.bank(report), w.bank(report), w.bank(report)]);
  assert.deepEqual(replies.map((r) => r.status), [200, 200, 200]);
  assert.equal(replies.reduce((sum, r) => sum + r.body.new, 0), 1);
  assert.equal((await w.bank(report)).body.new, 0);
  const seen = await staffOrder(w, order.id);
  assert.deepEqual([seen.status, seen.payments.length], ["paid", 1]);
});

test("two different transfers for one order at the same moment: one ticket, one duplicate", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await Promise.all([
    w.bank({ amountVnd: HOC_SINH, note: order.code }),
    w.bank({ amountVnd: HOC_SINH, note: order.code }),
  ]);
  const seen = await staffOrder(w, order.id);
  assert.deepEqual([seen.status, seen.payments.length], ["duplicate", 2]);
  assert.equal((await w.sql("SELECT 1 FROM tickets")).length, 1);
});

test("a wrong signature or a broken report stores nothing", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  const good = JSON.stringify({
    transactions: [{ id: "X1", amountVnd: HOC_SINH, note: order.code, at: w.now().toISOString() }],
  });
  const send = async (payload: string, signature: string | undefined, url = "/webhooks/fake") =>
    (await w.app.webhooks.inject({
      method: "POST",
      url,
      headers: { "content-type": "application/json", ...(signature ? { [FAKE_SIGNATURE_HEADER]: signature } : {}) },
      payload,
    })).statusCode;
  assert.equal(await send(good, undefined), 401);
  assert.equal(await send(good, signFake("other secret", good)), 401);
  assert.equal(await send(good.replace("39000", "1"), signFake("test-secret", good)), 401);
  assert.equal(await send("not json", signFake("test-secret", "not json")), 400);
  const negative = good.replace("39000", "-39000");
  assert.equal(await send(negative, signFake("test-secret", negative)), 400);
  assert.equal(await send(good, signFake("test-secret", good), "/webhooks/payos"), 404);
  assert.equal((await w.sql("SELECT 1 FROM bank_transfers")).length, 0);
  // The public port knows nothing about the pages.
  assert.equal((await w.app.webhooks.inject({ url: "/staff/orders" })).statusCode, 404);
});

test("money without an order is kept until staff handle it", async (t) => {
  const w = await startWorld(t);
  await w.bank({ ref: "A", amountVnd: 50_000, note: "tien ve chup anh" });
  await w.bank({ ref: "B", amountVnd: HOC_SINH, note: "DL1-999" });
  const list = await w.staff("GET", "/unmatched-payments");
  assertShape("staff.UnmatchedPaymentList", list.body);
  assert.deepEqual(list.body.payments.map((p: any) => [p.ref, p.reason]).sort(), [["A", "no_order"], ["B", "no_order"]]);
  const byRef = (ref: string) => list.body.payments.find((p: any) => p.ref === ref).id;

  const refunded = await w.staff("POST", `/unmatched-payments/${byRef("A")}/resolve`, { note: "đã chuyển trả", orderCode: null });
  assertShape("staff.UnmatchedPayment", refunded.body);
  assert.equal(refunded.body.resolveNote, "đã chuyển trả");
  assert.equal((await w.staff("POST", `/unmatched-payments/${byRef("A")}/resolve`, { note: "x", orderCode: null })).status, 409);

  // Naming the right order gives the customer the ticket. The number alone is enough.
  const order = await buy(w);
  const wrongCode = await w.staff("POST", `/unmatched-payments/${byRef("B")}/resolve`, { note: "x", orderCode: "DL1-555" });
  assert.deepEqual([wrongCode.status, wrongCode.body.error.code], [404, "order_not_found"]);
  const attached = await w.staff("POST", `/unmatched-payments/${byRef("B")}/resolve`, {
    note: "khách gõ nhầm số",
    orderCode: String(Number(order.code.split("-")[1])),
  });
  assert.deepEqual([attached.status, attached.body.resolvedCode], [200, order.code]);
  // This money came in before the order existed, so it is in time.
  assert.equal((await staffOrder(w, order.id)).status, "paid");
  assert.equal((await w.staff("POST", "/unmatched-payments/nope/resolve", { note: "x", orderCode: null })).status, 404);
});

test("yesterday's open problems stay on today's lists", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  const quiet = await buy(w);
  await w.advance(minutes(60));
  await w.bank({ amountVnd: HOC_SINH - 1000, note: order.code }, { ref: "lost", amountVnd: 5_000, note: "?" });
  await w.advance(minutes(24 * 60));
  const today = (await w.staff("GET", "/orders")).body.orders.map((o: any) => o.id);
  assert.deepEqual(today, [order.id]);
  assert.equal((await w.staff("GET", "/unmatched-payments")).body.payments.length, 1);
  const yesterday = (await w.staff("GET", "/orders?day=2026-12-22")).body;
  assertShape("staff.StaffOrderList", yesterday);
  assert.deepEqual(yesterday.orders.map((o: any) => o.id), [quiet.id, order.id]);
});

test("add-ons are paid by transfer at the counter too; anything odd goes to the list without an order", async (t) => {
  const w = await startWorld(t);
  const create = async () => {
    const { id } = (await w.booth("POST", "/addons", {
      items: [{ id: "extra_print", quantity: 2 }, { id: "digital_upgrade", quantity: 1 }],
    })).body;
    return (await w.staff("POST", `/addons/${id}/show-qr`)).body;
  };
  const addon = await create();
  assertShape("staff.AddonOrder", addon);
  assert.deepEqual([addon.code, addon.totalVnd, addon.status], ["DL1-M001", 40_000, "awaiting_payment"]);
  await w.bank({ amountVnd: 40_000, note: addon.bank.transferNote });
  const paid = (await w.booth("GET", `/addons/${addon.id}`)).body;
  assert.deepEqual([paid.status, paid.printState, paid.digitalUnlocked, paid.bank], ["paid", "waiting_to_print", true, null]);

  await w.bank({ ref: "again", amountVnd: 40_000, note: addon.code });
  const second = await create();
  await w.bank({ ref: "short", amountVnd: 10_000, note: second.code });
  const reasons = (await w.staff("GET", "/unmatched-payments")).body.payments.map((p: any) => [p.ref, p.reason, p.suggestedCode]);
  assert.deepEqual(reasons.sort(), [["again", "addon_not_waiting", addon.code], ["short", "addon_wrong_amount", second.code]]);

  // The code gets too old, the order does not. Staff show a new code, and late money still finds the order.
  await w.advance(minutes(31));
  const seen = async (id: string) => (await w.booth("GET", `/addons/${id}`)).body;
  assert.deepEqual([(await seen(second.id)).status, (await seen(second.id)).bank], ["awaiting_cash", null]);
  const again = (await w.staff("POST", `/addons/${second.id}/show-qr`)).body;
  assert.ok(again.bank.expiresAt > second.bank.expiresAt);
  await w.advance(minutes(31));
  await w.bank({ ref: "late", amountVnd: 40_000, note: second.code });
  assert.deepEqual([(await seen(second.id)).status, (await seen(second.id)).paymentMethod], ["paid", "qr"]);
});

test("staff may take cash or cancel while the QR code is shown", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const shown = async () => {
    const { id } = (await w.booth("POST", "/addons", { items: [{ id: "extra_print", quantity: 1 }] })).body;
    const both = await Promise.all([w.staff("POST", `/addons/${id}/show-qr`), w.staff("POST", `/addons/${id}/show-qr`)]);
    assert.deepEqual(both.map((r) => r.status), [200, 200]);
    assert.deepEqual(both[0].body.bank, both[1].body.bank, "two screens show the same code");
    return both[0].body;
  };
  const cash = await shown();
  const paid = (await w.staff("POST", `/addons/${cash.id}/confirm-cash`)).body;
  assert.deepEqual([paid.status, paid.paymentMethod, paid.bank], ["paid", "cash", null]);
  assert.equal((await w.staff("GET", "/shift")).body.cashCollectedVnd, 15_000);
  await w.bank({ ref: "twice", amountVnd: 15_000, note: cash.code });

  const dropped = await shown();
  assert.equal((await w.staff("POST", `/addons/${dropped.id}/cancel`, { reason: "khách đổi ý" })).body.status, "cancelled");
  assert.equal((await w.staff("POST", `/addons/${dropped.id}/show-qr`)).body.error.code, "invalid_state");
  await w.bank({ ref: "too-late", amountVnd: 15_000, note: dropped.code });
  const reasons = (await w.staff("GET", "/unmatched-payments")).body.payments.map((p: any) => [p.ref, p.reason]);
  assert.deepEqual(reasons.sort(), [["too-late", "addon_not_waiting"], ["twice", "addon_not_waiting"]]);
});

test("a new QR code keeps the order alive; paid orders do not change", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w);
  await w.advance(minutes(35));
  assert.equal((await w.pos("GET", `/orders/${order.id}`)).body.status, "expired");
  const renewed = (await w.pos("POST", `/orders/${order.id}/renew`)).body;
  assertShape("pos.Order", renewed);
  assert.equal(renewed.status, "awaiting_payment");
  assert.ok(Date.parse(renewed.bank.expiresAt) > w.now().getTime());
  await w.advance(minutes(20));
  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  const paid = (await w.pos("GET", `/orders/${order.id}`)).body;
  assert.equal(paid.status, "paid");
  assert.deepEqual((await w.pos("POST", `/orders/${order.id}/renew`)).body, paid);
  assert.deepEqual((await w.pos("POST", `/orders/${order.id}/cash`)).body, paid);
});

test("with the bank off only cash orders are taken", async (t) => {
  const w = await startWorld(t, { bank: { enabled: false } });
  assert.equal((await w.pos("GET", "/status")).body.paymentOnline, false);
  const res = await w.pos("POST", "/orders", {
    packageId: "hoc-sinh", people: 2, zaloPhone: null, zaloConsent: false, lang: "vi", method: "bank",
  });
  assert.deepEqual([res.status, res.body.error.code], [503, "payment_offline"]);
  assert.equal((await buy(w, { method: "cash" })).status, "awaiting_cash");
});

test("one reshoot per session, even when the booth asks many times at once", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  const { sessionId } = (await w.booth("POST", "/tickets/redeem", { code: ticket.pin })).body;
  const ask = (device = BOOTH_1) =>
    w.booth("POST", "/addons", { items: [{ id: "reshoot_3", quantity: 1 }], sessionId }, device);
  assert.equal((await ask(BOOTH_2)).body.error.code, "session_not_found");

  const asked = await Promise.all([ask(), ask(), ask(), ask()]);
  assert.deepEqual(asked.map((r) => r.status), [201, 201, 201, 201]);
  const live = await w.sql<{ id: string; code: string }>(
    "SELECT id, code FROM addon_orders WHERE session_id = $1 AND status <> 'cancelled'", [sessionId]);
  assert.equal(live.length, 1);

  // The customer pays an order that was replaced: the money goes to the list, not to the session.
  const replaced = asked.find((r) => r.body.id !== live[0]!.id)!.body;
  await w.bank({ ref: "old-code", amountVnd: 20_000, note: `${replaced.code} Cumulus` });
  assert.equal((await w.booth("GET", `/addons/${live[0]!.id}`)).body.status, "awaiting_cash");
  const [odd] = (await w.staff("GET", "/unmatched-payments")).body.payments;
  assert.deepEqual([odd.ref, odd.reason], ["old-code", "addon_not_waiting"]);

  await w.bank({ amountVnd: 20_000, note: `${live[0]!.code} Cumulus` });
  assert.equal((await w.booth("GET", `/addons/${live[0]!.id}`)).body.status, "paid");
  assert.equal((await ask()).status, 409);
});

test("a reshoot and extras are one bill, whatever the session ordered before", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  const { sessionId } = (await w.booth("POST", "/tickets/redeem", { code: ticket.pin })).body;
  const ask = (...ids: string[]) =>
    w.booth("POST", "/addons", { items: ids.map((id) => ({ id, quantity: 1 })), sessionId });
  const statusOf = async (id: string) => (await w.booth("GET", `/addons/${id}`)).body.status;

  assert.equal((await ask("reshoot_1", "reshoot_3")).status, 400);
  const alone = (await ask("reshoot_3")).body;
  const both = (await ask("reshoot_3", "extra_print")).body;
  assert.equal(both.totalVnd, 35_000);
  assert.deepEqual([await statusOf(alone.id), await statusOf(both.id)], ["cancelled", "awaiting_cash"]);

  await w.bank({ amountVnd: 35_000, note: `${both.code} Cumulus` });
  assert.equal(await statusOf(both.id), "paid");
  assert.equal((await ask("reshoot_1", "extra_print")).status, 409);
  assert.equal((await ask("extra_print")).status, 201);
});
