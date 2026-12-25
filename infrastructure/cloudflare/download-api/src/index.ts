import { handle, type AppCtx, type Limiter } from "./app.ts";
import { Db } from "./db.ts";
import { s3Storage } from "./storage.ts";
import { cleanExpired } from "./visits.ts";

/** Bindings and settings from wrangler.jsonc, secrets from `wrangler secret put`. */
export interface Env {
  HYPERDRIVE: { connectionString: string };
  CALLS: Limiter;
  PAGE_ORIGIN: string;
  KEEP_DAYS: number;
  LINK_HOURS: number;
  STORAGE_ENDPOINT: string;
  STORAGE_REGION: string;
  STORAGE_BUCKET: string;
  STORAGE_ACCESS_KEY_ID: string;
  STORAGE_SECRET_ACCESS_KEY: string;
}
interface Execution {
  waitUntil(work: Promise<unknown>): void;
}

function contextFrom(env: Env): AppCtx {
  for (const [name, value] of Object.entries({
    PAGE_ORIGIN: env.PAGE_ORIGIN,
    STORAGE_ENDPOINT: env.STORAGE_ENDPOINT,
    STORAGE_ACCESS_KEY_ID: env.STORAGE_ACCESS_KEY_ID,
    STORAGE_SECRET_ACCESS_KEY: env.STORAGE_SECRET_ACCESS_KEY,
  })) {
    if (!value) throw new Error(`${name} is not set`);
  }
  return {
    db: new Db(env.HYPERDRIVE.connectionString),
    storage: s3Storage({
      endpoint: env.STORAGE_ENDPOINT,
      region: env.STORAGE_REGION,
      bucket: env.STORAGE_BUCKET,
      accessKeyId: env.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
    }),
    limiter: env.CALLS,
    pageOrigin: env.PAGE_ORIGIN,
    settings: { keepDays: env.KEEP_DAYS, linkHours: env.LINK_HOURS },
  };
}

export default {
  async fetch(request: Request, env: Env, execution: Execution): Promise<Response> {
    const ctx = contextFrom(env);
    try {
      return await handle(request, ctx);
    } finally {
      execution.waitUntil(ctx.db.close());
    }
  },

  /** Once a day, see "triggers" in wrangler.jsonc. */
  async scheduled(_event: unknown, env: Env): Promise<void> {
    const ctx = contextFrom(env);
    try {
      const { cleaned, failed } = await cleanExpired(ctx);
      console.log("cleaned expired visits", { cleaned, failed });
      // Shows the run as failed in the dashboard.
      if (failed > 0) throw new Error(`${failed} visits could not be cleaned`);
    } finally {
      await ctx.db.close();
    }
  },
};
