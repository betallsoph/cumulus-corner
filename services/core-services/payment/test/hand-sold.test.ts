import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { minutes } from "../src/time.ts";
import { deliver, fakePayos, fakeSepay } from "./fake-providers.ts";
import {
  assertShape, buy, buyTicket, HOC_SINH, openShift, orderRequest, POS, staffOrder, startWorld, type World,
} from "./helpers.ts";

const ask = (over: object = {}) => ({ packageId: "hoc-sinh", people: 2, note: null, ...over });

/** Staff sell a ticket by hand, paid by transfer. Nobody has opened a shift. */
async function sell(w: World, over: object = {}) {
  const res = await w.staff("POST", "/tickets", ask({ method: "bank", ...over }));
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assertShape("staff.ManualTicketResponse", res.body);
  assert.equal(res.body.handover, null);
  return res.body.order;
}
const countOf = async (w: World, table: string) => (await w.sql(`SELECT 1 FROM ${table}`)).length;

test("right amount: the ticket comes by itself, with the shift and the drawer left alone", async (t) => {
  const w = await startWorld(t);
  const order = await sell(w, { note: "khách ở quầy" });
  assert.deepEqual(
    [order.source, order.method, order.status, order.deviceId, order.amountVnd, order.ticket, order.needsAction],
    ["manual", "bank", "awaiting_payment", null, HOC_SINH, null, false],
  );
  // The same code, QR text and deadline as an order from the iPad.
  const ipad = await buy(w);
  assert.equal(order.bank.transferNote, `${order.code} Cumulus`);
  assert.equal(order.bank.qrPayload.length, ipad.bank.qrPayload.length);
  assert.deepEqual([order.expiresAt, order.bank.expiresAt], [ipad.expiresAt, ipad.bank.expiresAt]);
  // The board shows the code of its own orders only. The one of an iPad order belongs on the iPad.
  const listed = (await w.staff("GET", "/orders")).body.orders;
  assert.deepEqual(listed.map((o: any) => [o.id, o.bank === null]).sort(), [[order.id, false], [ipad.id, true]].sort());
  assert.equal((await w.pos("GET", `/orders/${order.id}`, undefined, POS)).status, 404);
  assert.equal((await w.staff("POST", `/orders/${order.id}/reveal-pin`)).status, 409);

  await w.bank({ amountVnd: HOC_SINH, note: order.bank.transferNote });
  const paid = await staffOrder(w, order.id);
  assert.deepEqual([paid.status, paid.needsAction, paid.bank, paid.payments.length], ["paid", false, null, 1]);
  assert.deepEqual(paid.history.map((h: any) => [h.action, h.note, h.by]), [
    ["created", "khách ở quầy", "staff-board"], ["payment", null, null], ["ticket_issued", null, null],
  ]);
  const { pin } = (await w.staff("POST", `/orders/${order.id}/reveal-pin`)).body;
  assert.equal((await w.booth("POST", "/tickets/redeem", { code: pin })).status, 200);
  assert.deepEqual([await countOf(w, "shifts"), await countOf(w, "cash_entries")], [0, 0]);
});

test("wrong amount goes to staff, and no ticket comes out by itself", async (t) => {
  const w = await startWorld(t);
  for (const amountVnd of [HOC_SINH - 1000, HOC_SINH + 1]) {
    const order = await sell(w);
    await w.bank({ amountVnd, note: order.code });
    const seen = await staffOrder(w, order.id);
    assert.deepEqual([seen.status, seen.needsActionReason, seen.ticket, seen.bank], ["wrong_amount", "wrong_amount", null, null]);
    assert.equal((await w.staff("POST", `/orders/${order.id}/reveal-pin`)).status, 409);
    const issued = await w.staff("POST", `/orders/${order.id}/issue-ticket`, { note: "bù bằng tiền mặt" });
    assertShape("staff.OrderHandoverResponse", issued.body);
  }
});

test("late money: a ticket the same day, a question for staff the next day", async (t) => {
  const w = await startWorld(t);
  const [today, tomorrow] = [await sell(w), await sell(w)];
  await w.advance(minutes(31));
  const expired = await staffOrder(w, today.id);
  assert.deepEqual([expired.status, expired.bank], ["expired", null]);
  await w.bank({ amountVnd: HOC_SINH, note: today.code });
  const late = await staffOrder(w, today.id);
  assert.deepEqual([late.status, late.needsAction, late.ticket !== null], ["paid_late", false, true]);

  await w.advance(minutes(24 * 60));
  await w.bank({ amountVnd: HOC_SINH, note: tomorrow.code });
  const old = await staffOrder(w, tomorrow.id);
  assert.deepEqual([old.status, old.needsActionReason, old.ticket], ["paid_late", "late_no_ticket", null]);
});

test("paid twice: one ticket and one duplicate; the same report again counts for nothing", async (t) => {
  const w = await startWorld(t);
  const order = await sell(w);
  const report = { ref: "FT1", amountVnd: HOC_SINH, note: order.code };
  await Promise.all([w.bank(report), w.bank(report), w.bank(report)]);
  assert.deepEqual([(await staffOrder(w, order.id)).status, await countOf(w, "tickets")], ["paid", 1]);

  await w.bank({ ref: "FT2", amountVnd: HOC_SINH, note: order.code });
  const seen = await staffOrder(w, order.id);
  assert.deepEqual([seen.status, seen.needsActionReason, seen.payments.length], ["duplicate", "duplicate", 2]);
  assert.equal(await countOf(w, "tickets"), 1);
  assert.equal((await w.staff("POST", `/orders/${order.id}/resolve`, { note: "đã trả lại" })).body.needsAction, false);
});

test("cancelled before the money came: staff decide, no ticket by itself", async (t) => {
  const w = await startWorld(t);
  const order = await sell(w);
  const cancelled = await w.staff("POST", `/orders/${order.id}/cancel`, { note: "khách đổi ý" });
  assert.deepEqual([cancelled.body.status, cancelled.body.bank], ["cancelled", null]);
  await w.bank({ amountVnd: HOC_SINH, note: order.code });
  const seen = await staffOrder(w, order.id);
  assert.deepEqual([seen.status, seen.needsActionReason, seen.ticket], ["paid_late", "late_no_ticket", null]);
  assert.equal(await countOf(w, "tickets"), 0);
});

test("cancelled and paid at the same moment: a ticket or a question for staff, never both or neither", async (t) => {
  const w = await startWorld(t);
  for (let i = 0; i < 10; i++) {
    const order = await sell(w);
    const [cancel] = await Promise.all([
      w.staff("POST", `/orders/${order.id}/cancel`, { note: "khách đổi ý" }),
      w.bank({ amountVnd: HOC_SINH, note: order.code }),
    ]);
    const seen = await staffOrder(w, order.id);
    const expected = cancel.status === 200 ? ["paid_late", true, false] : ["paid", false, true];
    assert.deepEqual([seen.status, seen.needsAction, seen.ticket !== null], expected);
  }
});

async function twoProviders(t: TestContext) {
  const payos = await fakePayos(t);
  const sepay = await fakeSepay(t);
  return { w: await startWorld(t, {}, [payos.provider, sepay.provider]), payos, sepay };
}

test("payOS and SePay both report the same money, in either order: it counts once", async (t) => {
  const { w, payos, sepay } = await twoProviders(t);
  for (const [i, payosFirst] of [true, false].entries()) {
    const order = await sell(w);
    const link = payos.links.at(-1)!;
    assert.deepEqual([order.bank.qrPayload, link.amount], [`PAYOS-QR-${link.orderCode}`, HOC_SINH]);
    const reports = [payos.pay(w, link, `P${i}`), sepay.pay(w, HOC_SINH, `MBVCB ${link.description}`, `S${i}`)];
    for (const report of payosFirst ? reports : reports.reverse()) assert.equal((await deliver(w, report)).status, 200);
    const seen = await staffOrder(w, order.id);
    assert.deepEqual([seen.status, seen.needsAction, seen.payments.length], ["paid", false, 1]);
  }
  assert.equal(await countOf(w, "tickets"), 2);
});

test("payOS down: SePay's code; both down or the bank off: refused, nothing kept, cash still sells", async (t) => {
  const { w, payos } = await twoProviders(t);
  payos.state.trouble = "error";
  const order = await sell(w);
  assert.match(order.bank.qrPayload, /^000201010212/);
  assert.equal(order.bank.transferNote, `${order.code} Cumulus`);

  const alone = await fakePayos(t);
  alone.state.trouble = "error";
  for (const closed of [await startWorld(t, {}, [alone.provider]), await startWorld(t, { bank: { enabled: false } })]) {
    const refused = await closed.staff("POST", "/tickets", ask({ method: "bank" }));
    assert.deepEqual([refused.status, refused.body.error.code], [503, "payment_offline"]);
    assert.equal(await countOf(closed, "orders"), 0);
    await openShift(closed);
    const cash = await closed.staff("POST", "/tickets", ask({ method: "cash" }));
    assertShape("staff.OrderHandoverResponse", cash.body);
    assert.deepEqual([cash.body.order.status, cash.body.order.method, cash.body.order.bank], ["paid", "cash", null]);
  }
});

test("an old ticket makes a hand-sold one cheaper too, by transfer and for cash, once", async (t) => {
  const w = await startWorld(t);
  const usedTicket = async () => {
    const { pin } = await buyTicket(w);
    await w.booth("POST", "/tickets/redeem", { code: pin });
    return pin;
  };
  const first = await usedTicket();
  const offer = await w.staff("POST", "/repeat-offers", { code: first });
  assertShape("pos.RepeatOffer", offer.body);
  assert.equal(offer.body.prices["hoc-sinh"], 31_000);

  // The iPad started an order with the same code and nobody paid it. It gives way to the counter.
  const left = (await w.pos("POST", "/orders", orderRequest({ repeatCode: first }))).body;
  const order = await sell(w, { repeatCode: first });
  assert.deepEqual([order.amountVnd, order.discountVnd], [31_000, HOC_SINH - 31_000]);
  assert.equal((await staffOrder(w, left.id)).status, "cancelled");
  await w.bank({ amountVnd: 31_000, note: order.code });
  assert.equal((await staffOrder(w, order.id)).status, "paid");
  const again = await w.staff("POST", "/tickets", ask({ method: "bank", repeatCode: first }));
  assert.deepEqual([again.status, again.body.error.code], [404, "repeat_code_not_usable"]);

  // The drawer gets what the customer really paid. Without a shift the discount is not used up.
  const second = await usedTicket();
  const cash = () => w.staff("POST", "/tickets", ask({ repeatCode: second }));
  assert.equal((await cash()).body.error.code, "no_open_shift");
  await openShift(w, 0);
  assert.equal((await cash()).body.order.amountVnd, 31_000);
  assert.equal((await cash()).body.error.code, "repeat_code_not_usable");
  assert.equal((await w.staff("GET", "/shift")).body.cashCollectedVnd, 31_000);
});

test("guessing old codes on the board locks only its discount box", async (t) => {
  const w = await startWorld(t);
  for (let i = 1; i <= 4; i++) assert.equal((await w.staff("POST", "/repeat-offers", { code: `00000${i}` })).status, 404);
  const fifth = await w.staff("POST", "/tickets", ask({ method: "bank", repeatCode: "000005" }));
  assert.deepEqual([fifth.status, fifth.body.error.code, fifth.headers["retry-after"]], [429, "too_many_attempts", "300"]);
  assert.equal((await w.staff("POST", "/tickets", ask({ method: "card" }))).status, 400);
  await sell(w);
});
