import { execFileSync, spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * PAYMENT=real runs the tests against services/core-services/payment instead of the Go fake.
 * DATABASE_URL must then point to a PostgreSQL server where a scratch database may be created.
 */
export const realPayment = process.env.PAYMENT === "real";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "../dist");
const paymentDir = path.resolve(here, "../../services/core-services/payment");
const fakeBankSecret = "gateway-e2e";
const databaseName = "cumulus_gateway_e2e";

const envPath = path.join(here, ".stack-env.json");

export type StackEnv = {
  /** Process id of the payment server, real or fake. */
  fpPid: number;
  gwPid: number;
  baseUrl: string;
  posLink: string;
  staffLink: string;
  posDeviceId: string;
  revokedPosLink: string;
  staffKey: string;
  boothKey: string;
  boothKey2: string;
  /** Only with the real payment service. */
  databaseUrl: string | null;
};

export function readStackEnv(): StackEnv {
  return JSON.parse(readFileSync(envPath, "utf8")) as StackEnv;
}

export function writeStackEnv(env: StackEnv): void {
  writeFileSync(envPath, JSON.stringify(env, null, 2));
}

async function onServer(sql: string): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error("PAYMENT=real needs DATABASE_URL");
  const pg = createRequire(path.join(paymentDir, "package.json"))("pg") as {
    Client: new (o: { connectionString: string }) => {
      connect(): Promise<void>;
      query(q: string): Promise<unknown>;
      end(): Promise<void>;
    };
  };
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

export async function freshDatabase(): Promise<string> {
  await dropDatabase();
  await onServer(`CREATE DATABASE ${databaseName}`);
  const url = new URL(process.env.DATABASE_URL!);
  url.pathname = `/${databaseName}`;
  return url.toString();
}

export async function dropDatabase(): Promise<void> {
  await onServer(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`);
}

export function writeSettings(boothDevices: Record<string, number>): void {
  const shared = {
    discrepancyThresholdVnd: 10_000,
    reportRecipients: ["Area Manager (sample)", "Shop Owner (sample)"],
    boothDevices,
  };
  writeFileSync(
    path.join(dist, "payment-settings.json"),
    JSON.stringify(realPayment ? shared : { ...shared, addonAutoPaySeconds: 8 }, null, 2) + "\n",
  );
}

/** Starts the payment server on port 7001 and returns its process id. */
export function startPayment(databaseUrl: string | null): number {
  const settings = path.join(dist, "payment-settings.json");
  const child = databaseUrl
    ? spawn(process.execPath, ["src/main.ts"], {
        cwd: paymentDir,
        stdio: "ignore",
        detached: true,
        env: {
          ...process.env,
          DATABASE_URL: databaseUrl,
          PAYMENT_SETTINGS: settings,
          FAKE_BANK_SECRET: fakeBankSecret,
        },
      })
    : spawn(path.join(dist, "fake-payment"), ["-listen", "127.0.0.1:7001", "-settings", settings], {
        cwd: dist,
        stdio: "ignore",
        detached: true,
      });
  child.unref();
  return child.pid!;
}

/** The bank tells the real payment service about a transfer. */
export function sendTransfer(amountVnd: number, note: string): void {
  execFileSync(process.execPath, ["src/cli/fake-bank.ts", "--amount", String(amountVnd), "--note", note], {
    cwd: paymentDir,
    env: { ...process.env, FAKE_BANK_SECRET: fakeBankSecret },
  });
}
