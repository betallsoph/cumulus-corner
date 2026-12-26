import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { minutes, seconds } from "../src/time.ts";
import { assertShape, BOOTH_1, BOOTH_2, buy, buyTicket, openShift, staffOrder, startWorld, type World } from "./helpers.ts";

const redeem = (w: World, code: string, booth = BOOTH_1) => w.booth("POST", "/tickets/redeem", { code }, booth);
const reopen = (w: World, id: string, note = "Buồng 1 hư") => w.staff("POST", `/orders/${id}/reopen-ticket`, { note });
const code = (r: { status: number; body: any }) => [r.status, r.body?.error?.code];

const NO_PRINTER = { services: { print: null, media: null } };

/** A ticket that booth 1 has just taken. */
async function usedTicket(w: World) {
  const ticket = await buyTicket(w);
  const { sessionId } = (await redeem(w, ticket.pin)).body;
  return { ...ticket, sessionId: sessionId as string };
}

/** `print-worker` with these jobs, or one that only fails. */
async function printer(t: TestContext) {
  const state = { jobs: [] as { sessionId: string | null; state: string }[], broken: false };
  const server = createServer((_req, res) => {
    res.writeHead(state.broken ? 500 : 200, { "content-type": "application/json" }).end(JSON.stringify({ jobs: state.jobs }));
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => server.close());
  return { state, patch: { services: { print: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, media: null } } };
}

test("staff open a used ticket again: a new code, the same number, and the next booth gets a new session", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w, 500_000, "Lan");
  const ticket = await usedTicket(w);
  await w.advance(minutes(50));

  const res = await reopen(w, ticket.id);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assertShape("staff.OrderHandoverResponse", res.body);
  const { handover, order } = res.body;
  assert.notEqual(handover.pin, ticket.pin);
  assert.equal(handover.queueNumber, "A001");
  assert.equal(handover.expiresAt, new Date(w.now().getTime() + minutes(45)).toISOString());
  assert.deepEqual([order.ticket.usedAt, order.ticket.usedByBooth], [null, null]);
  const { action, note, by } = order.history.at(-1);
  assert.deepEqual([action, note, by], ["ticket_reopened", "Buồng 1 hư", "Lan"]);

  assert.equal((await redeem(w, ticket.pin, BOOTH_2)).status, 404);
  const again = await redeem(w, handover.pin, BOOTH_2);
  assertShape("booth.RedeemedTicket", again.body);
  assert.notEqual(again.body.sessionId, ticket.sessionId);
  assert.equal((await staffOrder(w, ticket.id)).ticket.usedByBooth, 2);
  assert.equal((await redeem(w, handover.pin, BOOTH_1)).status, 404);
});

test("a booth that comes back hears that its session was opened again elsewhere", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const ticket = await usedTicket(w);
  const session = (id: string, booth = BOOTH_1) => w.booth("GET", `/sessions/${id}`, undefined, booth);
  const before = await session(ticket.sessionId);
  assertShape("booth.BoothSession", before.body);
  assert.deepEqual(before.body, { sessionId: ticket.sessionId, reopenedAt: null });

  const { pin } = (await reopen(w, ticket.id)).body.handover;
  const after = await session(ticket.sessionId);
  assertShape("booth.BoothSession", after.body);
  assert.equal(after.body.reopenedAt, w.now().toISOString());
  const { sessionId } = (await redeem(w, pin, BOOTH_2)).body;
  assert.equal((await session(sessionId, BOOTH_2)).body.reopenedAt, null);

  assert.deepEqual(code(await session(sessionId)), [404, "session_not_found"], "the session of another booth");
  assert.deepEqual(code(await session("ses_none")), [404, "session_not_found"]);
  assert.deepEqual(code(await session(ticket.sessionId, "dev-unknown")), [403, "unknown_booth"]);
});

test("the old session sells nothing more, and the new one may pay for a reshoot", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const ticket = await usedTicket(w);
  const { pin } = (await reopen(w, ticket.id)).body.handover;
  const reshoot = (sessionId: string, booth: string) =>
    w.booth("POST", "/addons", { items: [{ id: "reshoot_1", quantity: 1 }], paymentMethod: "cash", sessionId }, booth);
  assert.deepEqual(code(await reshoot(ticket.sessionId, BOOTH_1)), [404, "session_not_found"]);
  const { sessionId } = (await redeem(w, pin, BOOTH_2)).body;
  assert.equal((await reshoot(sessionId, BOOTH_2)).status, 201);
});

test("a ticket stays closed when it was not used, was used yesterday, or nobody has the shift", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  const ticket = await usedTicket(w);
  assert.deepEqual(code(await reopen(w, ticket.id)), [409, "no_open_shift"]);
  await openShift(w);
  assert.deepEqual(code(await reopen(w, (await buyTicket(w)).id)), [409, "invalid_state"]);
  assert.deepEqual(code(await reopen(w, (await buy(w)).id)), [409, "invalid_state"]);
  assert.deepEqual(code(await reopen(w, "ord_none")), [404, "order_not_found"]);
  assert.deepEqual(code(await reopen(w, ticket.id, " ")), [400, "invalid_request"]);
  await w.advance(minutes(24 * 60));
  assert.deepEqual(code(await reopen(w, ticket.id)), [409, "invalid_state"]);
  assert.equal((await w.sql("SELECT 1 FROM photo_sessions WHERE reopened_at IS NOT NULL")).length, 0);
});

test("a session with a sheet printed or on its way is not opened again", async (t) => {
  const { state, patch } = await printer(t);
  const w = await startWorld(t, patch);
  await openShift(w);
  const ticket = await usedTicket(w);
  for (const job of ["waiting", "printing", "done", "stuck"]) {
    state.jobs = [{ sessionId: ticket.sessionId, state: job }];
    assert.deepEqual(code(await reopen(w, ticket.id)), [409, "already_printed"], job);
  }
  state.broken = true;
  assert.deepEqual(code(await reopen(w, ticket.id)), [503, "print_offline"]);
  state.broken = false;
  state.jobs = [{ sessionId: ticket.sessionId, state: "cancelled" }, { sessionId: "ses_other", state: "done" }, { sessionId: null, state: "done" }];
  assert.equal((await reopen(w, ticket.id)).status, 200);
});

test("two people press at once: one new code", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const ticket = await usedTicket(w);
  const both = await Promise.all([reopen(w, ticket.id), reopen(w, ticket.id)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
});

test("a ticket that already made another one cheaper stays used, until that order is cancelled", async (t) => {
  const w = await startWorld(t, NO_PRINTER);
  await openShift(w);
  const ticket = await usedTicket(w);
  const cheap = await buy(w, { repeatCode: ticket.pin });
  assert.deepEqual(code(await reopen(w, ticket.id)), [409, "discount_taken"]);
  await w.staff("POST", `/orders/${cheap.id}/cancel`, { note: "khách đổi ý" });
  const { pin } = (await reopen(w, ticket.id)).body.handover;
  // The old code earns no discount any more. The new one does, once a booth has taken it.
  assert.deepEqual(code(await w.staff("POST", "/repeat-offers", { code: ticket.pin })), [404, "repeat_code_not_usable"]);
  await redeem(w, pin, BOOTH_2);
  await w.advance(seconds(150));
  assert.equal((await w.staff("POST", "/repeat-offers", { code: pin })).status, 200);
});
