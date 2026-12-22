import assert from "node:assert/strict";
import { test } from "node:test";
import { minutes } from "../src/time.ts";
import { assertShape, BOOTH_1, BOOTH_2, buy, buyTicket, HOC_SINH, openShift, staffOrder, startWorld, type World } from "./helpers.ts";

const close = (w: World, countedAmountVnd: number, note: string | null = null) =>
  w.staff("POST", "/shift/close", { countedAmountVnd, note });
const cashAddon = async (w: World) =>
  (await w.booth("POST", "/addons", { items: [{ id: "extra_print", quantity: 1 }], paymentMethod: "cash" })).body;

test("cash from orders, counter tickets and add-ons adds up in the drawer", async (t) => {
  const w = await startWorld(t);
  const order = await buy(w, { method: "cash" });
  const addon = await cashAddon(w);
  for (const url of [`/orders/${order.id}/confirm-cash`, `/addons/${addon.id}/confirm-cash`]) {
    assert.equal((await w.staff("POST", url)).body.error.code, "no_open_shift");
  }
  const manual = { packageId: "cap-doi", people: 2, note: null };
  assert.equal((await w.staff("POST", "/tickets", manual)).body.error.code, "no_open_shift");

  const shift = await openShift(w);
  assertShape("staff.Shift", shift);
  assert.equal((await w.staff("POST", "/shift/open", { staffName: "Mai", openingAmountVnd: 0 })).body.error.code, "shift_already_open");

  const paid = await w.staff("POST", `/orders/${order.id}/confirm-cash`);
  assertShape("staff.OrderHandoverResponse", paid.body);
  assert.deepEqual(paid.body.order.payments, []);
  const sold = await w.staff("POST", "/tickets", manual);
  assert.equal(sold.status, 201);
  assertShape("staff.OrderHandoverResponse", sold.body);
  assert.equal(sold.body.order.source, "manual");
  const added = await w.staff("POST", `/addons/${addon.id}/confirm-cash`);
  assertShape("staff.AddonOrder", added.body);
  assert.equal(added.body.printState, "waiting_to_print");

  const state = (await w.staff("GET", "/shift")).body;
  assertShape("staff.ShiftState", state);
  assert.deepEqual(state.entries.map((e: any) => e.source), ["ticket_order", "manual_ticket", "addon"]);
  const expected = 500_000 + HOC_SINH + 79_000 + 15_000;
  assert.equal(state.shift.expectedAmountVnd, expected);

  const closed = await close(w, expected - 20_000, "thiếu tiền");
  assertShape("staff.ShiftCloseResult", closed.body);
  assert.deepEqual([closed.body.level, closed.body.differenceVnd], ["alert", -20_000]);
  assert.deepEqual(closed.body.alert.recipients, ["Area Manager (sample)", "Shop Owner (sample)"]);
  assert.equal((await close(w, 0)).body.error.code, "no_open_shift");
  const alerts = (await w.staff("GET", "/alerts")).body;
  assertShape("staff.DiscrepancyAlertList", alerts);
  assert.equal(alerts.alerts.length, 1);
});

test("two people tap collected at once: one ticket, one drawer entry", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const order = await buy(w, { method: "cash" });
  const addon = await cashAddon(w);
  for (const url of [`/orders/${order.id}/confirm-cash`, `/addons/${addon.id}/confirm-cash`]) {
    const both = await Promise.all([w.staff("POST", url), w.staff("POST", url)]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  }
  assert.equal((await w.staff("GET", "/shift")).body.cashCollectedVnd, HOC_SINH + 15_000);
  assert.equal((await w.sql("SELECT 1 FROM tickets")).length, 1);
});

test("cash confirmed while the shift is closing is either counted in or refused", async (t) => {
  const w = await startWorld(t);
  for (let i = 0; i < 8; i++) {
    await openShift(w, 0);
    const order = await buy(w, { method: "cash" });
    const [cash, end] = await Promise.all([w.staff("POST", `/orders/${order.id}/confirm-cash`), close(w, 0)]);
    assert.equal(end.status, 200);
    assert.equal(end.body.expectedAmountVnd, cash.status === 200 ? HOC_SINH : 0);
    if (cash.status !== 200) assert.equal(cash.body.error.code, "no_open_shift");
  }
});

test("differences under the limit are recorded but not reported", async (t) => {
  const w = await startWorld(t);
  await openShift(w, 500_000);
  assert.equal((await close(w, 500_000)).body.level, "match");
  await openShift(w, 490_001);
  const small = await close(w, 500_000);
  assert.deepEqual([small.body.level, small.body.alert], ["small", null]);
  assert.equal((await w.staff("GET", "/alerts")).body.alerts.length, 0);

  await openShift(w, 510_000);
  const [handover] = (await w.staff("GET", "/alerts")).body.alerts;
  assert.deepEqual([handover.type, handover.differenceVnd, handover.expectedAmountVnd], ["handover", 10_000, 500_000]);
  assert.deepEqual((await w.sql("SELECT handover_diff_vnd AS d FROM shifts ORDER BY opened_at, id")).length, 3);
  const shifts = (await w.staff("GET", "/shifts")).body;
  assertShape("staff.ShiftList", shifts);
  assert.equal(shifts.shifts.length, 3);
});

test("stop in the middle of a shift and start again: nothing is lost", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const ticket = await buyTicket(w);
  const cash = await buy(w, { method: "cash" });
  await w.staff("POST", `/orders/${cash.id}/confirm-cash`);
  const waiting = await buy(w);
  const before = {
    orders: (await w.staff("GET", "/orders")).body,
    shift: (await w.staff("GET", "/shift")).body,
  };
  await w.restart();
  assert.deepEqual({ orders: (await w.staff("GET", "/orders")).body, shift: (await w.staff("GET", "/shift")).body }, before);
  assert.equal(before.shift.shift.expectedAmountVnd, 500_000 + HOC_SINH);
  assert.equal((await w.booth("POST", "/tickets/redeem", { code: ticket.pin })).status, 200);
  await w.bank({ amountVnd: HOC_SINH, note: waiting.code });
  assert.equal((await staffOrder(w, waiting.id)).ticket.queueNumber, "A003");
});

test("a failure in the middle of a write leaves no half-done order", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const order = await buy(w, { method: "cash" });
  // The ticket is the last thing written, so make exactly that step fail.
  await w.sql("ALTER TABLE tickets ADD CONSTRAINT broken CHECK (false) NOT VALID");
  const res = await w.staff("POST", `/orders/${order.id}/confirm-cash`);
  assert.deepEqual([res.status, res.body], [500, { error: { code: "internal", message: "something went wrong" } }]);
  // PostgreSQL puts the whole failing row, ticket code included, in the error detail. It must not be logged.
  const logged = w.log.join("");
  assert.match(logged, /violates check constraint/);
  assert.doesNotMatch(logged, /Failing row/);
  assert.equal((await staffOrder(w, order.id)).status, "awaiting_cash");
  assert.equal((await w.staff("GET", "/shift")).body.cashCollectedVnd, 0);
  // The bank is told 500, so it sends the report again later.
  const byBank = await buy(w);
  const report = { ref: "FT9", amountVnd: HOC_SINH, note: byBank.code };
  assert.equal((await w.bank(report)).status, 500);
  await w.sql("ALTER TABLE tickets DROP CONSTRAINT broken");
  assert.deepEqual((await w.bank(report)).body, { received: 1, new: 1 });
  assert.equal((await staffOrder(w, byBank.id)).status, "paid");
  assert.equal((await w.staff("POST", `/orders/${order.id}/confirm-cash`)).status, 200);
});

test("cash orders run out of time too", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const order = await buy(w);
  await w.advance(minutes(25));
  // Choosing cash starts the waiting time again, so the walk to the counter is not cut short.
  await w.pos("POST", `/orders/${order.id}/cash`);
  await w.advance(minutes(25));
  assert.equal((await staffOrder(w, order.id)).status, "awaiting_cash");
  await w.advance(minutes(6));
  assert.equal((await w.staff("POST", `/orders/${order.id}/confirm-cash`)).status, 409);
  assert.equal((await staffOrder(w, order.id)).status, "expired");
});

test("add-on limits, prices and ownership", async (t) => {
  const w = await startWorld(t);
  const bad = async (items: unknown, paymentMethod = "cash") =>
    (await w.booth("POST", "/addons", { items, paymentMethod })).status;
  assert.equal(await bad([{ id: "extra_print", quantity: 11 }]), 400);
  assert.equal(await bad([{ id: "extra_print", quantity: 6 }, { id: "extra_print", quantity: 6 }]), 400);
  assert.equal(await bad([{ id: "extra_print", quantity: 0 }]), 400);
  assert.equal(await bad([{ id: "gold_frame", quantity: 1 }]), 400);
  assert.equal(await bad([{ id: "extra_print", quantity: 1, amountVnd: 1 }]), 400);
  assert.equal(await bad([]), 400);
  const addon = await cashAddon(w);
  assert.equal((await w.booth("GET", `/addons/${addon.id}`, undefined, BOOTH_1)).status, 200);
  assert.equal((await w.booth("GET", `/addons/${addon.id}`, undefined, BOOTH_2)).status, 404);
  assert.equal((await w.booth("GET", "/catalog", undefined, "stranger")).body.error.code, "unknown_booth");
  assert.equal((await w.staff("POST", `/addons/${addon.id}/cancel`, { reason: "  " })).status, 400);
  const cancelled = (await w.staff("POST", `/addons/${addon.id}/cancel`, { reason: "khách đổi ý" })).body;
  assert.deepEqual([cancelled.status, cancelled.cancelReason], ["cancelled", "khách đổi ý"]);
  assert.equal((await w.staff("POST", `/addons/${addon.id}/confirm-cash`)).body.error.code, "no_open_shift");
});

test("history, drawer entries and reports cannot be edited or deleted", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const order = await buy(w, { method: "cash" });
  await w.staff("POST", `/orders/${order.id}/confirm-cash`);
  await close(w, 0);
  for (const table of ["order_history", "cash_entries", "discrepancy_alerts"]) {
    await assert.rejects(w.sql(`DELETE FROM ${table}`), /append only/);
    await assert.rejects(w.sql(`UPDATE ${table} SET shop_code = 'X'`), /append only/);
  }
});
