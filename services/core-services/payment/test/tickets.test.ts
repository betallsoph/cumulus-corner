import assert from "node:assert/strict";
import { test } from "node:test";
import { queueLabel } from "../src/tickets.ts";
import { minutes, seconds } from "../src/time.ts";
import { assertShape, BOOTH_1, BOOTH_2, buyTicket, staffOrder, startWorld, type World } from "./helpers.ts";

const redeem = (w: World, code: string, booth = BOOTH_1) => w.booth("POST", "/tickets/redeem", { code }, booth);
/** A code that is certainly not `pin`. */
const wrong = (pin: string, by = 1) => String((Number(pin) + by) % 1_000_000).padStart(6, "0");

test("queue numbers read A001, A999, B001", () => {
  assert.deepEqual([1, 21, 999, 1000].map(queueLabel), ["A001", "A021", "A999", "B001"]);
});

test("a booth trades the code for one photo session", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  const res = await redeem(w, ticket.pin);
  assert.equal(res.status, 200);
  assertShape("booth.RedeemedTicket", res.body);
  assert.deepEqual([res.body.packageId, res.body.people, res.body.queueNumber], ["hoc-sinh", 2, "A001"]);
  const seen = await staffOrder(w, ticket.id);
  assert.deepEqual([seen.ticket.usedByBooth, seen.ticket.usedAt], [1, w.now().toISOString()]);
  assert.equal((await w.staff("POST", `/orders/${ticket.id}/reveal-pin`)).status, 409);
});

test("two booths send the same code at once: only one gets the session", async (t) => {
  const w = await startWorld(t);
  // Four rounds: a booth that lost five in a row would be locked, which is a different answer.
  for (let i = 0; i < 4; i++) {
    const ticket = await buyTicket(w);
    const statuses = await Promise.all([redeem(w, ticket.pin, BOOTH_1), redeem(w, ticket.pin, BOOTH_2)]);
    assert.deepEqual(statuses.map((r) => r.status).sort(), [200, 404]);
  }
  assert.equal((await w.sql("SELECT 1 FROM photo_sessions")).length, 4);
});

test("a booth that lost the network sends the code again and gets the same session", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  const first = await redeem(w, ticket.pin);
  await w.advance(seconds(119));
  assert.deepEqual((await redeem(w, ticket.pin)).body, first.body);
  assert.equal((await redeem(w, ticket.pin, BOOTH_2)).status, 404);
  await w.advance(seconds(2));
  assert.equal((await redeem(w, ticket.pin)).status, 404);
});

test("wrong, used and expired codes all get the same answer", async (t) => {
  const w = await startWorld(t);
  const used = await buyTicket(w);
  const expired = await buyTicket(w);
  await redeem(w, used.pin);
  const answers = [await redeem(w, wrong(used.pin), BOOTH_2), await redeem(w, used.pin, BOOTH_2)];
  await w.advance(minutes(45));
  answers.push(await redeem(w, expired.pin, BOOTH_2));
  for (const a of answers) {
    assert.equal(a.status, 404);
    assert.deepEqual(a.body, answers[0]!.body);
  }
  assert.equal(answers[0]!.body.error.code, "ticket_not_usable");
});

test("five wrong codes in a row lock that booth for five minutes, and only that booth", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  const heard: unknown[] = [];
  w.app.ctx.live.addStaff({ send: (event, data) => event === "booth_lock" && heard.push(data) });
  for (let i = 1; i <= 4; i++) assert.equal((await redeem(w, wrong(ticket.pin, i))).status, 404);
  const fifth = await redeem(w, wrong(ticket.pin, 5));
  assert.deepEqual([fifth.status, fifth.body.error.code, fifth.headers["retry-after"]], [429, "too_many_attempts", "300"]);
  assertShape("staff.BoothLock", heard[0]);
  assert.equal(heard.length, 1);

  await w.advance(minutes(2));
  const right = await redeem(w, ticket.pin);
  assert.deepEqual([right.status, right.headers["retry-after"]], [429, "180"]);
  await w.advance(minutes(3));
  assert.equal((await redeem(w, ticket.pin)).status, 200);
  assert.equal((await redeem(w, "12345")).status, 400);
});

test("a right code clears the count of wrong ones", async (t) => {
  const w = await startWorld(t);
  const a = await buyTicket(w);
  const b = await buyTicket(w);
  const bad = [1, 2, 3, 4].map((i) => wrong(a.pin, i)).filter((c) => c !== b.pin);
  for (const c of bad) await redeem(w, c);
  assert.equal((await redeem(w, a.pin)).status, 200);
  for (const c of bad) assert.equal((await redeem(w, c)).status, 404);
  assert.equal((await redeem(w, b.pin)).status, 200);
});

test("two locks at the same time do not count past the limit", async (t) => {
  const w = await startWorld(t);
  const ticket = await buyTicket(w);
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => redeem(w, wrong(ticket.pin, i + 1))));
  assert.equal(all.filter((r) => r.status === 404).length, 4);
  assert.equal(all.filter((r) => r.status === 429).length, 8);
});

test("codes are erased after use and after expiry, and never reach the log", async (t) => {
  const w = await startWorld(t);
  const used = await buyTicket(w);
  const expired = await buyTicket(w);
  await redeem(w, used.pin);
  await w.staff("POST", `/orders/${expired.id}/reveal-pin`);
  const pins = async () => (await w.sql<{ pin: string }>("SELECT pin FROM tickets WHERE pin IS NOT NULL")).map((r) => r.pin);
  assert.deepEqual((await pins()).sort(), [used.pin, expired.pin].sort());
  await w.advance(seconds(121));
  assert.deepEqual(await pins(), [expired.pin]);
  await w.advance(minutes(45));
  assert.deepEqual(await pins(), []);

  // An iPad that comes back later sees a paid order without a code, still in the agreed shape.
  const order = (await w.pos("GET", `/orders/${used.id}`)).body;
  assertShape("pos.Order", order);
  assert.deepEqual([order.status, order.ticket], ["paid", null]);
  assert.equal((await staffOrder(w, used.id)).ticket.queueNumber, "A001");

  await redeem(w, used.pin);
  const log = w.log.join("");
  assert.ok(!log.includes(used.pin) && !log.includes(expired.pin));
  const history = JSON.stringify(await w.sql("SELECT * FROM redeem_attempts, order_history"));
  assert.ok(!history.includes(`"${used.pin}"`));
});

test("two usable tickets never share a code", async (t) => {
  const w = await startWorld(t);
  const { pin } = await buyTicket(w);
  await buyTicket(w);
  await assert.rejects(w.sql("UPDATE tickets SET pin = $1", [pin]), /tickets_usable_pin/);
});

test("queue numbers start again at A001 every day", async (t) => {
  const w = await startWorld(t);
  await buyTicket(w);
  assert.equal((await staffOrder(w, (await buyTicket(w)).id)).ticket.queueNumber, "A002");
  // START is 14:00 at the shop; ten hours later is the next day there, though still the same day in UTC.
  await w.advance(minutes(10 * 60));
  assert.equal((await staffOrder(w, (await buyTicket(w)).id)).ticket.queueNumber, "A001");
});
