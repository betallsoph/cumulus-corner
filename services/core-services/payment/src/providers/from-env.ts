import type { Settings } from "../settings.ts";
import { seconds } from "../time.ts";
import { PAYOS_NOTE_LENGTH, payosProvider } from "./payos.ts";
import type { Provider } from "./provider.ts";
import { sepayProvider } from "./sepay.ts";

/** An add-on code has the prefix, an M and the number. This leaves room for 99,999 of them. */
const LONGEST_PREFIX = PAYOS_NOTE_LENGTH - 6;
const SAMPLE_ACCOUNT = /^0+$/;

/** All values, none of them, or a clear stop: half a set of keys is always a mistake. */
function readKeys<K extends string>(env: NodeJS.ProcessEnv, names: Record<K, string>): Record<K, string> | null {
  const pairs = Object.entries<string>(names).map(([key, name]) => [key, env[name]?.trim() ?? "", name] as const);
  const missing = pairs.filter(([, value]) => value === "").map(([, , name]) => name);
  if (missing.length === pairs.length) return null;
  if (missing.length > 0) throw new Error(`${missing.join(" and ")} must be set too, or remove the others`);
  return Object.fromEntries(pairs) as Record<K, string>;
}

/** The real providers whose keys are in the environment, in the order they are tried. */
export function providersFromEnv(env: NodeJS.ProcessEnv, settings: Settings): Provider[] {
  const { bank, shop } = settings;
  const timeoutMs = seconds(bank.timeoutSeconds);
  const found = new Map<string, Provider>();

  const payos = readKeys(env, {
    clientId: "PAYOS_CLIENT_ID",
    apiKey: "PAYOS_API_KEY",
    checksumKey: "PAYOS_CHECKSUM_KEY",
  });
  if (payos) {
    if (shop.orderCodePrefix.length > LONGEST_PREFIX) {
      throw new Error(`payOS allows ${PAYOS_NOTE_LENGTH} characters in a note, so shop.orderCodePrefix can have ${LONGEST_PREFIX} at most`);
    }
    found.set("payos", payosProvider(payos, { returnUrl: bank.returnUrl, timeoutMs }));
  }

  const sepay = readKeys(env, { webhookSecret: "SEPAY_WEBHOOK_SECRET", apiToken: "SEPAY_API_TOKEN" });
  if (sepay) {
    if (SAMPLE_ACCOUNT.test(bank.account.accountNumber)) {
      throw new Error("bank.account in the settings is still the sample one, SePay needs the shop's real account");
    }
    found.set("sepay", sepayProvider(sepay, { account: bank.account, timeoutMs }));
  }
  return bank.order.flatMap((name) => found.get(name) ?? []);
}
