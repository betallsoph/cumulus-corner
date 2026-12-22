import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { FAKE_SIGNATURE_HEADER, signFake } from "../providers/fake.ts";

const usage = `Pretends to be the bank: reports one incoming transfer to the payment service.

  npm run fake-bank -- --amount 39000 --note "DL1-417 Cumulus"

  --amount      whole VND
  --note        what the customer wrote, normally the order code
  --ref         transaction id; repeat an old one to test a report that arrives twice
  --minutes-ago the customer paid this many minutes ago (default 0)
  --times       send the same report this many times (default 1)
  --url         default http://127.0.0.1:7002

FAKE_BANK_SECRET must be the same as the one the payment service runs with.`;

const { values } = parseArgs({
  options: {
    amount: { type: "string" },
    note: { type: "string" },
    ref: { type: "string" },
    "minutes-ago": { type: "string", default: "0" },
    times: { type: "string", default: "1" },
    url: { type: "string", default: "http://127.0.0.1:7002" },
    help: { type: "boolean", default: false },
  },
});

const amountVnd = Number(values.amount);
const secret = process.env.FAKE_BANK_SECRET;
if (values.help || !Number.isInteger(amountVnd) || amountVnd <= 0 || values.note === undefined || !secret) {
  console.error(usage);
  process.exit(values.help ? 0 : 2);
}

const body = JSON.stringify({
  transactions: [
    {
      id: values.ref ?? `FAKE-${randomUUID().slice(0, 8)}`,
      amountVnd,
      note: values.note,
      at: new Date(Date.now() - Number(values["minutes-ago"]) * 60_000).toISOString(),
    },
  ],
});
for (let i = 0; i < Number(values.times); i++) {
  const res = await fetch(new URL("/webhooks/fake", values.url), {
    method: "POST",
    headers: { "content-type": "application/json", [FAKE_SIGNATURE_HEADER]: signFake(secret, body) },
    body,
  });
  console.log(res.status, await res.text());
  if (!res.ok) process.exitCode = 1;
}
