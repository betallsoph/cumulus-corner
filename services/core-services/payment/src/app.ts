import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { pino, type LoggerOptions } from "pino";
import { askProviders } from "./ask.ts";
import { Backup } from "./backup.ts";
import { loadCatalog } from "./catalog.ts";
import { Checklists } from "./checklists.ts";
import type { Ctx } from "./context.ts";
import { createPool, migrate } from "./db.ts";
import { DeviceWatch } from "./devices.ts";
import { buildApi } from "./http/api.ts";
import { buildWebhooks } from "./http/webhooks.ts";
import { Live } from "./live.ts";
import { fakeProvider } from "./providers/fake.ts";
import type { Provider } from "./providers/provider.ts";
import { QrDesk } from "./qr.ts";
import type { Settings } from "./settings.ts";
import { startLoop, sweepOnce } from "./sweeper.ts";
import { seconds, type Clock } from "./time.ts";

export interface AppOptions {
  settings: Settings;
  databaseUrl: string;
  clock?: Clock;
  log?: FastifyBaseLogger;
  /** Turns the fake bank on. Never set this in a real shop. */
  fakeBankSecret?: string | undefined;
  /** Real payment providers, the one to try first at the front. */
  providers?: Provider[];
  /** Tests run the sweeper and the questions to the providers by hand together with their own clock. */
  autoSweep?: boolean;
}

export interface App {
  api: FastifyInstance;
  webhooks: FastifyInstance;
  ctx: Ctx;
  backup: Backup;
  sweep(): Promise<void>;
  ask(): Promise<void>;
  close(): Promise<void>;
}

/** Database errors can carry whole rows in `detail`, ticket codes included, so only safe parts are logged. */
export const loggerOptions: LoggerOptions = {
  serializers: {
    err: (err: Error & { code?: unknown }) => ({
      type: err.name,
      code: err.code,
      message: err.message,
      stack: err.stack,
    }),
  },
};

export async function createApp(options: AppOptions): Promise<App> {
  const { settings, databaseUrl } = options;
  const log = options.log ?? (pino(loggerOptions) as FastifyBaseLogger);
  const clock = options.clock ?? (() => new Date());
  const pool = createPool(databaseUrl);
  // A dropped idle connection is replaced on the next query; without this handler it would end the process.
  pool.on("error", (err) => log.error({ err }, "database connection lost"));
  try {
    for (const name of await migrate(pool)) log.info({ name }, "database structure updated");
  } catch (err) {
    await pool.end();
    throw err;
  }
  const providers = options.fakeBankSecret
    ? [fakeProvider(options.fakeBankSecret, settings.bank.account)]
    : (options.providers ?? []);
  const ctx: Ctx = {
    settings,
    catalog: loadCatalog(settings),
    pool,
    clock,
    live: new Live((err) => log.error({ err }, "could not tell the pages about a change")),
    qr: new QrDesk(providers),
    log,
  };
  const watch = new DeviceWatch(ctx);
  const backup = new Backup(settings, databaseUrl, clock, log);
  const api = buildApi({ ctx, watch, backup, checklists: new Checklists(ctx), log });
  const webhooks = buildWebhooks(ctx, log);
  const loops = options.autoSweep === false ? [] : [
    startLoop(ctx, "sweeper", () => sweepOnce(ctx, watch)),
    startLoop(ctx, "asking the payment providers", () => askProviders(ctx), seconds(5)),
  ];
  return {
    api,
    webhooks,
    ctx,
    backup,
    sweep: () => sweepOnce(ctx, watch),
    ask: () => askProviders(ctx),
    async close() {
      await webhooks.close();
      await api.close();
      await Promise.all(loops.map((stop) => stop()));
      await ctx.live.idle();
      await backup.idle();
      await pool.end();
    },
  };
}
