import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { providersFromEnv } from "../src/providers/from-env.ts";
import { signPayos } from "../src/providers/payos.ts";
import { makeSettings } from "../src/settings.ts";
import { minutes, seconds } from "../src/time.ts";
import { deliver, fakePayos, fakeSepay, payosReport, sepayReport, SHOP_ACCOUNT } from "./fake-providers.ts";
import { assertShape, buy, HOC_SINH, orderRequest, staffOrder, startWorld, type World } from "./helpers.ts";

async function world(t: TestContext) {
  const payos = await fakePayos(t);
  const sepay = await fakeSepay(t);
  const w = await startWorld(t, {}, [payos.provider, sepay.provider]);
  return { w, payos, sepay };
}

const status = async (w: World, id: string) => (await staffOrder(w, id)).status;
const unmatched = async (w: World) => (await w.staff("GET", "/unmatched-payments?day=2026-12-22")).body.payments;

test("payOS signs the way its document says", () => {
  // The example printed on https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/.
  const data = {
    orderCode: 123, amount: 3000, description: "VQRIO123", accountNumber: "12345678", reference: "TF230204212323",
    transactionDateTime: "2023-02-04 18:25:00", currency: "VND", paymentLinkId: "124c33293c43417ab7879e14c8d9eb18",
    code: "00", desc: "Thành công", counterAccountBankId: "", counterAccountBankName: "", counterAccountName: "",
    counterAccountNumber: "", virtualAccountName: "", virtualAccountNumber: "",
  };
  const key = "1a54716c8f0efb2744fb28b6e38b25da7f67a925d98bc1c18bd8faaecadd7675";
  assert.equal(signPayos(key, data), "412e915d2871504ed31be63c8f62a149a4410d34c4c42affc9006ef9917eaa03");
});

test("payOS makes the code, its report brings the ticket", async (t) => {
  const { w, payos } = await world(t);
  const order = await buy(w);
  const link = payos.links[0]!;
  assert.equal(order.bank.qrPayload, `PAYOS-QR-${link.orderCode}`);
  assert.equal(order.bank.transferNote, "DL1001");
  assert.deepEqual([link.amount, link.expiredAt], [HOC_SINH, w.now().getTime() / 1000 + 30 * 60]);

  // The note is unreadable, the number we gave payOS is enough.
  const report = payos.pay(w, link, "FT1", { description: "CUSTOMER THANH TOAN" });
  assert.deepEqual(await deliver(w, report), { status: 200, text: '{"success":true}' });
  assert.equal(await status(w, order.id), "paid");

  assert.deepEqual(await deliver(w, report), { status: 200, text: '{"success":true}' });
  assert.equal(await status(w, order.id), "paid");
});

test("payOS down in any way: SePay's code is shown, and payOS is left alone for a minute", async (t) => {
  const { w, payos, sepay } = await world(t);
  let tried = 0;
  for (const trouble of ["error", "silent", "refuses", "wrong amount"] as const) {
    payos.state.trouble = trouble;
    const order = await buy(w);
    assert.equal(order.bank.transferNote, `${order.code} Cumulus`, trouble);
    assert.match(order.bank.qrPayload, new RegExp(`^000201010212.*${SHOP_ACCOUNT.accountNumber}`));
    assert.equal(payos.state.created, ++tried, trouble);

    await buy(w);
    assert.equal(payos.state.created, tried, "still resting");
    await w.advance(seconds(60));

    const report = sepay.pay(w, HOC_SINH, `MBVCB ${order.code} Cumulus`, `FT-${trouble}`);
    assert.deepEqual(await deliver(w, report), { status: 200, text: '{"success":true}' });
    assert.equal(await status(w, order.id), "paid");
  }
  payos.state.trouble = "none";
  assert.match((await buy(w)).bank.qrPayload, /^PAYOS-QR-/);
});

test("no provider works: the iPad is told, and no order is left behind", async (t) => {
  const payos = await fakePayos(t);
  payos.state.trouble = "error";
  const w = await startWorld(t, {}, [payos.provider]);
  const res = await w.pos("POST", "/orders", orderRequest());
  assert.deepEqual([res.status, res.body.error.code], [503, "payment_offline"]);
  assert.equal((await w.sql("SELECT 1 FROM orders")).length, 0);
  assert.equal((await w.pos("POST", "/orders", orderRequest({ method: "cash" }))).status, 201);

  // With nobody else to turn to, payOS is tried again at once.
  payos.state.trouble = "none";
  assert.match((await buy(w)).bank.qrPayload, /^PAYOS-QR-/);
});

test("a new code for the same order: money on the old one still counts", async (t) => {
  const { w, payos } = await world(t);
  const order = await buy(w);
  await w.advance(minutes(11));
  const renewed = (await w.pos("POST", `/orders/${order.id}/renew`)).body;
  assertShape("pos.Order", renewed);
  assert.notEqual(renewed.bank.qrPayload, order.bank.qrPayload);
  assert.equal(payos.links.length, 2);
  await deliver(w, payos.pay(w, payos.links[0]!, "FT1", { description: "" }));
  assert.equal(await status(w, order.id), "paid");
});

test("add-on orders go through the same providers", async (t) => {
  const { w, payos } = await world(t);
  const { id } = (await w.booth("POST", "/addons", { items: [{ id: "extra_print", quantity: 1 }] })).body;
  assert.equal(payos.links.length, 0, "no provider is asked until staff show a code");
  const res = await w.staff("POST", `/addons/${id}/show-qr`);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(payos.links[0]!.description, "DL1M001");
  await deliver(w, payos.pay(w, payos.links[0]!, "FT1", { description: "" }));
  assert.equal((await w.sql<{ status: string }>("SELECT status FROM addon_orders"))[0]!.status, "paid");
});

test("both providers report the same money, in either order: it counts once", async (t) => {
  const { w, payos, sepay } = await world(t);
  for (const [i, payosFirst] of [true, false].entries()) {
    const order = await buy(w);
    const link = payos.links.at(-1)!;
    // Different bank numbers: the order and the time have to be enough.
    const reports = [payos.pay(w, link, `P${i}`), sepay.pay(w, HOC_SINH, `MBVCB ${link.description}`, `S${i}`)];
    for (const report of payosFirst ? reports : reports.reverse()) {
      assert.equal((await deliver(w, report)).text, '{"success":true}');
    }
    const seen = await staffOrder(w, order.id);
    assert.deepEqual([seen.status, seen.needsAction, seen.payments.length], ["paid", false, 1]);
  }
  assert.deepEqual(await unmatched(w), []);
});

test("both reports arriving at the same moment still count once", async (t) => {
  const { w, payos, sepay } = await world(t);
  for (let i = 0; i < 10; i++) {
    const order = await buy(w);
    const link = payos.links.at(-1)!;
    await Promise.all([
      deliver(w, payos.pay(w, link, `P${i}`)),
      deliver(w, sepay.pay(w, HOC_SINH, link.description, `S${i}`)),
    ]);
    const seen = await staffOrder(w, order.id);
    assert.deepEqual([seen.status, seen.payments.length], ["paid", 1]);
  }
  // The same when only the bank's number links them: no card may stay open.
  for (let i = 0; i < 10; i++) {
    await buy(w);
    await Promise.all([
      deliver(w, sepay.pay(w, HOC_SINH, "CUSTOMER THANH TOAN", `B${i}`)),
      deliver(w, payos.pay(w, payos.links.at(-1)!, `B${i}`)),
    ]);
  }
  assert.deepEqual((await unmatched(w)).filter((p: any) => !p.resolvedAt), []);
});

test("a customer who really pays twice is still seen, with both providers reporting", async (t) => {
  const { w, payos, sepay } = await world(t);
  const order = await buy(w);
  const link = payos.links[0]!;
  const first = [payos.pay(w, link, "P1"), sepay.pay(w, HOC_SINH, "DL1001", "S1")];
  const second = [payos.pay(w, link, "P2"), sepay.pay(w, HOC_SINH, "DL1001", "S2")];
  const payments = [];
  for (const report of [first[0]!, first[1]!, second[1]!, second[0]!]) {
    assert.equal((await deliver(w, report)).status, 200);
    payments.push((await staffOrder(w, order.id)).payments.length);
  }
  // The second payment shows as soon as one side reports it.
  assert.deepEqual(payments, [1, 1, 2, 2]);
  const seen = await staffOrder(w, order.id);
  assert.deepEqual([seen.status, seen.needsActionReason], ["duplicate", "duplicate"]);
});

test("SePay cannot tell the order but payOS can: the open card closes by itself", async (t) => {
  const { w, payos, sepay } = await world(t);
  const order = await buy(w);
  await deliver(w, sepay.pay(w, HOC_SINH, "CUSTOMER THANH TOAN", "FT77"));
  assert.equal((await unmatched(w))[0].resolvedAt, null);

  await deliver(w, payos.pay(w, payos.links[0]!, "FT77"));
  assert.equal(await status(w, order.id), "paid");
  const [card] = await unmatched(w);
  assertShape("staff.UnmatchedPayment", card);
  assert.ok(card.resolvedAt);
  assert.match(card.resolveNote, /DL1-001$/);
});

test("staff already gave the money to an order: the second report changes nothing", async (t) => {
  const { w, payos, sepay } = await world(t);
  const order = await buy(w);
  await deliver(w, sepay.pay(w, HOC_SINH, "CUSTOMER THANH TOAN", "FT77"));
  const [card] = await unmatched(w);
  const res = await w.staff("POST", `/unmatched-payments/${card.id}/resolve`, { note: "đúng khách này", orderCode: order.code });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  await deliver(w, payos.pay(w, payos.links[0]!, "FT77"));
  assert.equal((await staffOrder(w, order.id)).payments.length, 1);
  assert.equal(await status(w, order.id), "paid");
});

test("a report that never came: we ask, and the late report does not count again", async (t) => {
  const { w, payos, sepay } = await world(t);
  const first = await buy(w);
  payos.state.trouble = "error";
  await w.advance(1);
  // payOS worked for the first order and fails for the second, so each side has one to ask about.
  const second = await buy(w);
  payos.state.trouble = "none";
  const lost = [
    payos.pay(w, payos.links[0]!, "P1"),
    sepay.pay(w, HOC_SINH, `${second.code} Cumulus`, "S1"),
  ];
  // The list holds the whole account: other people's money must not turn into cards.
  for (let i = 0; i < 3; i++) sepay.pay(w, 1_000_000, "tien hang thang 12", `X${i}`);

  await w.app.ask();
  assert.equal(await status(w, first.id), "awaiting_payment", "too early to ask");
  await w.advance(seconds(30));
  await w.app.ask();
  assert.equal(await status(w, first.id), "paid");
  assert.equal(await status(w, second.id), "paid");
  assert.equal(sepay.asked.at(-1)!.get("page"), "2");
  assert.deepEqual(await unmatched(w), []);

  for (const report of lost) await deliver(w, report);
  for (const { id } of [first, second]) {
    const seen = await staffOrder(w, id);
    assert.deepEqual([seen.status, seen.payments.length], ["paid", 1]);
  }
  const asked = payos.state.asked;
  await w.advance(minutes(1));
  await w.app.ask();
  assert.equal(payos.state.asked, asked, "paid orders are not asked about");
});

test("asking goes on while the order waits, once more after that, and then stops", async (t) => {
  const { w, payos } = await world(t);
  const order = await buy(w);
  payos.state.trouble = "error";
  for (let i = 0; i < 70; i++) {
    await w.advance(seconds(30));
    await w.app.ask();
  }
  assert.equal(payos.state.asked, 61);

  payos.state.trouble = "none";
  await deliver(w, payos.pay(w, payos.links[0]!, "P1"));
  assert.equal(await status(w, order.id), "paid_late");
});

test("reports that are not for us: bad signature, outgoing money, payOS's own example", async (t) => {
  const { w, sepay } = await world(t);
  const real = sepay.pay(w, HOC_SINH, "DL1-001", "S1");
  assert.equal((await deliver(w, { ...real, body: real.body.replace("39000", "99000") })).status, 401);
  assert.equal((await deliver(w, { ...real, headers: {} })).status, 401);
  const forged = payosReport({ orderCode: 1, amount: 39_000 });
  assert.equal((await deliver(w, { ...forged, body: forged.body.replace("39000", "39001") })).status, 401);
  assert.equal((await deliver(w, { ...forged, body: "[]" })).status, 400);

  const out = sepayReport(w, { id: 5, transferType: "out", transferAmount: 39_000, content: "DL1-001" });
  assert.deepEqual(await deliver(w, out), { status: 200, text: '{"success":true}' });
  const example = payosReport({ orderCode: 123, amount: 3000, reference: "TF230204212323", code: "00", desc: "Thành công" });
  assert.deepEqual(await deliver(w, example), { status: 200, text: '{"success":true}' });
  assert.equal((await w.sql("SELECT 1 FROM bank_transfers")).length, 0);
});

test("keys never reach the log", async (t) => {
  const { w, payos } = await world(t);
  payos.state.trouble = "error";
  await buy(w);
  await w.advance(seconds(30));
  await w.app.ask();
  const text = w.log.join("\n");
  assert.match(text, /no QR code from this provider/);
  assert.doesNotMatch(text, /api-key-1|checksum-1|webhook-secret-1|token-1/);
});

test("starting up: whole sets of keys only, and never with sample settings", () => {
  const real = makeSettings({ bank: { account: SHOP_ACCOUNT } });
  const payos = { PAYOS_CLIENT_ID: "a", PAYOS_API_KEY: "b", PAYOS_CHECKSUM_KEY: "c" };
  const sepay = { SEPAY_WEBHOOK_SECRET: "d", SEPAY_API_TOKEN: "e" };
  const names = (env: NodeJS.ProcessEnv, settings = real) => providersFromEnv(env, settings).map((p) => p.name);
  assert.deepEqual(names({}), []);
  assert.deepEqual(names({ ...sepay, ...payos }), ["payos", "sepay"]);
  assert.deepEqual(names({ ...sepay, ...payos }, makeSettings({ bank: { account: SHOP_ACCOUNT, order: ["sepay", "payos"] } })), ["sepay", "payos"]);
  assert.throws(() => names({ PAYOS_CLIENT_ID: "a", PAYOS_API_KEY: "" }), /PAYOS_API_KEY and PAYOS_CHECKSUM_KEY must be set/);
  assert.throws(() => names(sepay, makeSettings()), /still the sample one/);
  assert.throws(() => names(payos, makeSettings({ shop: { orderCodePrefix: "DL14" } })), /can have 3 at most/);
  assert.throws(() => makeSettings({ bank: { order: ["payos"] } }), /bank\.order/);
});
