import assert from "node:assert/strict";
import { test } from "node:test";
import { minutes } from "../src/time.ts";
import { assertShape, BOOTH_1, BOOTH_2, buyTicket, openShift, startWorld, type World } from "./helpers.ts";

const redeem = (w: World, code: string, booth = BOOTH_1) => w.booth("POST", "/tickets/redeem", { code }, booth);
const code = (r: { status: number; body: any }) => [r.status, r.body?.error?.code];
const NO_PRINTER = { services: { print: null, media: null } };

/** Customers of booth 1 who want more photos and are on their way to the counter. */
async function away(w: World, item = "reshoot_3") {
  const ticket = await buyTicket(w);
  const session = (await redeem(w, ticket.pin)).body;
  await w.advance(minutes(9));
  return { ticket, session, order: await askForMore(w, session.sessionId, item) };
}

async function askForMore(w: World, sessionId: string, item = "reshoot_3") {
  const res = await w.booth("POST", "/addons", { items: [{ id: item, quantity: 1 }], sessionId });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
}

test("customers pay for more photos at the counter and come back with their old code", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const { ticket, session, order } = await away(w);
  assert.equal(session.resume, null);
  assert.deepEqual(code(await redeem(w, ticket.pin)), [409, "reshoot_not_paid"]);

  // Others use the booth meanwhile.
  const next = await buyTicket(w);
  assert.equal((await redeem(w, next.pin)).status, 200);
  assert.equal((await w.staff("POST", `/addons/${order.id}/confirm-cash`)).status, 200);
  await w.advance(minutes(14));

  assert.deepEqual(code(await redeem(w, ticket.pin, BOOTH_2)), [409, "other_booth"]);
  const back = await redeem(w, ticket.pin);
  assert.equal(back.status, 200, JSON.stringify(back.body));
  assertShape("booth.RedeemedTicket", back.body);
  assert.deepEqual(back.body, { ...session, resume: { reshootShots: 3 } });

  // The answer may get lost on the way. After two minutes the code is used up.
  assert.deepEqual((await redeem(w, ticket.pin)).body, back.body);
  await w.advance(minutes(2));
  assert.deepEqual(code(await redeem(w, ticket.pin)), [404, "ticket_not_usable"]);
});

test("customers who changed their mind come back without more photos, and may still buy some", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const { ticket, session, order } = await away(w);
  assert.equal((await w.staff("POST", `/addons/${order.id}/cancel`, { reason: "Khách đổi ý" })).status, 200);
  assert.deepEqual((await redeem(w, ticket.pin)).body.resume, { reshootShots: 0 });

  const second = await askForMore(w, session.sessionId, "reshoot_1");
  assert.deepEqual(code(await redeem(w, ticket.pin)), [409, "reshoot_not_paid"]);
  await w.staff("POST", `/addons/${second.id}/confirm-cash`);
  assert.deepEqual((await redeem(w, ticket.pin)).body.resume, { reshootShots: 1 });
});

test("a right code typed before the money is there never locks the booth", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const { ticket } = await away(w);
  for (let i = 0; i < 8; i++) assert.equal((await redeem(w, ticket.pin)).status, 409);
  assert.deepEqual(code(await redeem(w, "000000")), [404, "ticket_not_usable"]);
});

test("customers who never left the booth cannot use their code twice", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const ticket = await buyTicket(w);
  const { sessionId } = (await redeem(w, ticket.pin)).body;
  await w.advance(minutes(5));
  assert.equal((await w.booth("POST", "/addons", { items: [{ id: "extra_print", quantity: 1 }], sessionId })).status, 201);
  assert.deepEqual(code(await redeem(w, ticket.pin)), [404, "ticket_not_usable"]);
});

test("staff opened the ticket again for another booth, so the old code is dead", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const { ticket, order } = await away(w);
  await w.staff("POST", `/addons/${order.id}/confirm-cash`);
  assert.equal((await w.staff("POST", `/orders/${ticket.id}/reopen-ticket`, { note: "Buồng 1 hư" })).status, 200);
  assert.deepEqual(code(await redeem(w, ticket.pin)), [404, "ticket_not_usable"]);
});

test("codes are forgotten the next day", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const { ticket, order } = await away(w);
  await w.staff("POST", `/addons/${order.id}/confirm-cash`);
  await w.advance(minutes(24 * 60));
  assert.deepEqual(await w.sql("SELECT 1 FROM photo_sessions WHERE return_code IS NOT NULL"), []);
  assert.deepEqual(code(await redeem(w, ticket.pin)), [404, "ticket_not_usable"]);
});
