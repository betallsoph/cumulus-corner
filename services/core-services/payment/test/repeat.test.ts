import assert from "node:assert/strict";
import { test } from "node:test";
import { minutes } from "../src/time.ts";
import { assertShape, BOOTH_1, buy, buyTicket, openShift, orderRequest, staffOrder, startWorld, type World } from "./helpers.ts";

const offer = (w: World, code: string, ipad?: string) => w.pos("POST", "/repeat-offers", { code }, ipad);
const order = (w: World, repeatCode: string, over: object = {}) => w.pos("POST", "/orders", orderRequest({ repeatCode, ...over }));
const refused = async (reply: Promise<{ status: number; body: any }>) => {
  const res = await reply;
  assert.deepEqual([res.status, res.body.error?.code], [404, "repeat_code_not_usable"]);
};
/** A ticket whose session has started. */
async function usedTicket(w: World) {
  const ticket = await buyTicket(w);
  assert.equal((await w.booth("POST", "/tickets/redeem", { code: ticket.pin }, BOOTH_1)).status, 200);
  return ticket;
}
const wrong = (code: string, n = 1) => String((Number(code) + n) % 1_000_000).padStart(6, "0");

test("a used ticket makes the next round 20% cheaper, once, and the cheap one earns nothing", async (t) => {
  const w = await startWorld(t);
  const old = await buyTicket(w);
  await refused(offer(w, old.pin));
  await w.booth("POST", "/tickets/redeem", { code: old.pin });
  // Long after the code stopped opening booths.
  await w.advance(minutes(30));

  const res = await offer(w, old.pin);
  assertShape("pos.RepeatOffer", res.body);
  assert.deepEqual(res.body, {
    percentOff: 20,
    prices: { "hoc-sinh": 31_000, "cap-doi": 63_000, "nhom-ban": 79_000, "vip-dem": 119_000, "thuong-luu": 135_000 },
  });

  const cheap = await order(w, old.pin, { packageId: "nhom-ban" });
  assertShape("pos.Order", cheap.body);
  assert.deepEqual([cheap.status, cheap.body.amountVnd, cheap.body.discountVnd], [201, 79_000, 20_000]);
  await w.bank({ amountVnd: 79_000, note: cheap.body.bank.transferNote });
  const paid = (await w.pos("GET", `/orders/${cheap.body.id}`)).body;
  assert.equal(paid.status, "paid");
  const seen = await staffOrder(w, cheap.body.id);
  assert.deepEqual([seen.amountVnd, seen.discountVnd], [79_000, 20_000]);

  await refused(offer(w, old.pin));
  await refused(order(w, old.pin));
  await w.booth("POST", "/tickets/redeem", { code: paid.ticket.pin });
  await refused(offer(w, paid.ticket.pin));
  assert.equal((await buy(w)).discountVnd, 0);
});

test("starting over moves the discount to the new order and cancels the old one", async (t) => {
  const w = await startWorld(t);
  await openShift(w);
  const old = await usedTicket(w);
  const first = (await order(w, old.pin)).body;
  const second = (await order(w, old.pin, { method: "cash", packageId: "cap-doi" })).body;
  assert.deepEqual([second.status, second.amountVnd], ["awaiting_cash", 63_000]);
  const gone = await staffOrder(w, first.id);
  assert.deepEqual([gone.status, gone.history.at(-1).note], ["cancelled", "Khách đặt lại đơn giảm giá"]);

  // Money for the cancelled order still arrives: staff decide, no second cheap ticket comes out.
  await w.bank({ amountVnd: 31_000, note: first.bank.transferNote });
  const late = await staffOrder(w, first.id);
  assert.deepEqual([late.status, late.needsActionReason, late.ticket], ["paid_late", "late_no_ticket", null]);

  assert.equal((await w.staff("POST", `/orders/${second.id}/confirm-cash`)).status, 200);
  assert.equal((await w.staff("GET", "/shift")).body.shift.expectedAmountVnd, 563_000);
  await refused(offer(w, old.pin));
});

test("two iPads with the same code at the same moment sell one cheap ticket", async (t) => {
  const w = await startWorld(t);
  const old = await usedTicket(w);
  const both = await Promise.all(["ipad-1", "ipad-2"].map((ipad) => w.pos("POST", "/orders", orderRequest({ repeatCode: old.pin }), ipad)));
  assert.deepEqual(both.map((r) => r.status), [201, 201]);
  const states = await w.sql<{ status: string }>("SELECT status FROM orders WHERE discount_vnd > 0 ORDER BY status");
  assert.deepEqual(states.map((s) => s.status), ["awaiting_payment", "cancelled"]);
});

test("an order nobody paid for gives the discount back, and the day's end takes it away", async (t) => {
  const w = await startWorld(t);
  const old = await usedTicket(w);
  const left = (await order(w, old.pin)).body;
  await w.advance(minutes(31));
  assert.equal((await staffOrder(w, left.id)).status, "expired");
  assert.equal((await offer(w, old.pin)).status, 200);

  const midnight = Date.parse(`${w.now().toISOString().slice(0, 10)}T17:00:00Z`);
  await w.advance(midnight - w.now().getTime() - minutes(1));
  assert.equal((await offer(w, old.pin)).status, 200);
  await w.advance(minutes(1));
  await refused(offer(w, old.pin));
  assert.deepEqual(await w.sql("SELECT 1 FROM tickets WHERE repeat_code IS NOT NULL"), []);
});

test("guessing codes locks the iPad's discount box, not its ticket sales", async (t) => {
  const w = await startWorld(t);
  const old = await usedTicket(w);
  for (let i = 1; i <= 4; i++) await refused(i % 2 ? offer(w, wrong(old.pin, i)) : order(w, wrong(old.pin, i)));
  const fifth = await offer(w, wrong(old.pin, 5));
  assert.deepEqual([fifth.status, fifth.body.error.code, fifth.headers["retry-after"]], [429, "too_many_attempts", "300"]);
  assert.equal((await offer(w, old.pin)).status, 429);
  assert.equal((await order(w, old.pin)).status, 429);
  await buy(w);
  assert.equal((await offer(w, old.pin, "ipad-2")).status, 200);
  await w.advance(minutes(5));
  assert.equal((await offer(w, old.pin)).status, 200);
  assert.ok(!w.log.join("").includes(old.pin));
});
