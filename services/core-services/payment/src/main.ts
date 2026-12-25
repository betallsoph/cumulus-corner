import { createApp } from "./app.ts";
import { providersFromEnv } from "./providers/from-env.ts";
import { loadSettings } from "./settings.ts";

function address(name: string, fallback: string): { host: string; port: number } {
  const text = process.env[name] ?? fallback;
  const cut = text.lastIndexOf(":");
  const port = Number(text.slice(cut + 1));
  if (cut < 1 || !Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`${name} must look like 127.0.0.1:7001`);
  }
  return { host: text.slice(0, cut), port };
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required, see .env.example");
const fakeBankSecret = process.env.FAKE_BANK_SECRET || undefined;
if (fakeBankSecret && process.env.NODE_ENV === "production") {
  throw new Error("FAKE_BANK_SECRET must not be set in production: anyone who knows it can print free tickets");
}
const settings = loadSettings(process.env.PAYMENT_SETTINGS || undefined);
const providers = providersFromEnv(process.env, settings);
if (fakeBankSecret && providers.length > 0) {
  throw new Error("FAKE_BANK_SECRET and real payment keys must not be set together");
}
const apiAddress = address("PAYMENT_LISTEN", "127.0.0.1:7001");
const webhookAddress = address("PAYMENT_WEBHOOK_LISTEN", "127.0.0.1:7002");

const app = await createApp({
  settings,
  databaseUrl,
  fakeBankSecret,
  providers,
});
await app.api.listen(apiAddress);
await app.webhooks.listen(webhookAddress);
if (fakeBankSecret) app.ctx.log.warn("the fake bank is on: for development only");
else if (providers.length > 0) app.ctx.log.info({ providers: providers.map((p) => p.name) }, "payment providers, first one first");
else app.ctx.log.warn("no payment provider has keys, so customers can only pay cash");

let closing = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (closing) return;
    closing = true;
    app.close().then(
      () => process.exit(0),
      (err) => {
        app.ctx.log.error({ err }, "did not stop cleanly");
        process.exit(1);
      },
    );
  });
}
