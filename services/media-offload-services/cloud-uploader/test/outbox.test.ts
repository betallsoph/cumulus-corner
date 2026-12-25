import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOTH_2, info, newCode, shoot, startWorld, type World } from "./helpers.ts";
import { assertShape } from "./shapes.ts";

async function outbox(w: World, before?: Date) {
  const query = before ? `?before=${encodeURIComponent(before.toISOString())}` : "";
  const res = await fetch(`${w.base}/shop/outbox${query}`);
  const body: any = await res.json();
  assert.equal(res.status, 200, JSON.stringify(body));
  assertShape("media.MediaOutbox", body);
  return body;
}

test("the outbox counts what is left and names the last finished visit of each booth", async (t) => {
  const w = await startWorld(t);
  const empty = await outbox(w);
  assert.deepEqual([empty.cloud, empty.waiting, empty.failed, empty.receiving, empty.booths], ["reachable", 0, 0, 0, []]);
  assert.ok(Date.now() - Date.parse(empty.lastCloudAnswerAt) < 5_000);

  w.cloud.offline = true;
  await shoot(w, { sessionId: "ses_a" });
  await shoot(w, { sessionId: "ses_b" });
  await w.call("PUT", newCode(), info(), BOOTH_2);
  const stuck = await outbox(w);
  assert.deepEqual([stuck.cloud, stuck.waiting, stuck.receiving], ["unreachable", 2, 1]);
  assert.deepEqual(stuck.booths.map((b: any) => [b.boothNumber, b.sessionId]), [[1, "ses_b"]]);
  assert.ok(stuck.lastCloudAnswerAt, "the time of the last answer stays");

  // The morning asks about yesterday only, and a booth that gave up long ago holds nobody up.
  await w.sql("UPDATE media.visits SET completed_at = completed_at - interval '1 day' WHERE session_id = 'ses_a'");
  await w.sql("UPDATE media.visits SET created_at = created_at - interval '2 days' WHERE completed_at IS NULL");
  const yesterday = await outbox(w, new Date(Date.now() - 3_600_000));
  assert.deepEqual([yesterday.waiting, yesterday.receiving], [1, 0]);

  w.cloud.offline = false;
  await w.until("both visits are in the cloud", async () => (await outbox(w)).waiting === 0);
});

test("a visit that arrives late does not hide a newer one of the same booth", async (t) => {
  const w = await startWorld(t);
  await shoot(w, { sessionId: "ses_new", shotAt: "2026-12-26T12:00:00Z" });
  await shoot(w, { sessionId: "ses_old", shotAt: "2026-12-26T11:00:00Z" });
  assert.deepEqual((await outbox(w)).booths.map((b: any) => b.sessionId), ["ses_new"]);
});

test("a visit the cloud refuses is told apart from one that only waits", async (t) => {
  const w = await startWorld(t);
  const code = newCode();
  w.cloud.refuse.set(code, [409, "visit_conflict"]);
  await w.call("PUT", code, info());
  await w.file(code, "photo-1.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(100).fill(1)]));
  await w.call("POST", `${code}/complete`, { files: [{ name: "photo-1.jpg", bytes: 104 }] });
  await w.until("it is set aside", async () => (await outbox(w)).failed === 1);
  assert.deepEqual([(await outbox(w)).cloud, (await outbox(w)).waiting], ["reachable", 1]);
});

test("a wrong shop key is no way to the cloud, and no cloud is said plainly", async (t) => {
  const wrong = await outbox(await startWorld(t, {}, { key: `ccs_${"x".repeat(43)}` }));
  assert.deepEqual([wrong.cloud, wrong.lastCloudAnswerAt], ["unreachable", null]);
  const none = await startWorld(t, {}, { cloud: false });
  assert.deepEqual([(await outbox(none)).cloud, (await outbox(none)).lastCloudAnswerAt], ["not_connected", null]);
  assert.equal((await fetch(`${none.base}/shop/outbox?before=yesterday`)).status, 400);
});
