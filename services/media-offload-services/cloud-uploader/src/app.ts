import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { pino, type LoggerOptions } from "pino";
import { cleanOnce } from "./clean.ts";
import { Cloud } from "./cloud.ts";
import type { Ctx } from "./context.ts";
import { createPool, migrate } from "./db.ts";
import { Disk } from "./disk.ts";
import { buildApi } from "./http/api.ts";
import { startLoop } from "./loop.ts";
import { Pictures } from "./pictures.ts";
import { Quiet } from "./quiet.ts";
import type { Settings } from "./settings.ts";
import { Uploader } from "./upload.ts";
import { Visits } from "./visits.ts";

export interface AppOptions {
  settings: Settings;
  databaseUrl: string;
  /** Where the photos are kept. */
  dir: string;
  /** Null while there is no cloud: photos are saved and wait. */
  cloud: { url: string; key: string } | null;
  log?: FastifyBaseLogger;
}

export interface App {
  api: FastifyInstance;
  ctx: Ctx;
  close(): Promise<void>;
}

/** Database errors can carry whole rows in `detail`, codes included, so only safe parts are logged. */
export const loggerOptions: LoggerOptions = {
  serializers: {
    err: (err: Error & { code?: unknown }) => ({ type: err.name, code: err.code, message: err.message, stack: err.stack }),
  },
};

export async function createApp({ settings, databaseUrl, dir, cloud, log: ownLog }: AppOptions): Promise<App> {
  const log = ownLog ?? (pino(loggerOptions) as FastifyBaseLogger);
  const pool = createPool(databaseUrl);
  // A dropped idle connection is replaced on the next query; without this handler it would end the process.
  pool.on("error", (err) => log.error({ err }, "database connection lost"));
  try {
    for (const name of await migrate(pool)) log.info({ name }, "database structure updated");
    const { quietSeconds, maxWaitSeconds, stallSeconds, retryFirstSeconds, retryMaxSeconds } = settings.upload;
    const ctx: Ctx = { settings, pool, disk: await Disk.open(dir), quiet: new Quiet(quietSeconds, maxWaitSeconds), log };
    const visits = new Visits(ctx);
    const pause = { log, retryFirstMs: retryFirstSeconds * 1000, retryMaxMs: retryMaxSeconds * 1000 };
    const loops = [
      startLoop({ ...pause, name: "cleaning the disk", everyMs: 3_600_000, job: async () => (await cleanOnce(ctx), false) }),
    ];
    const line = cloud ? new Cloud(cloud.url, cloud.key, stallSeconds) : null;
    if (line) {
      const uploader = new Uploader(ctx, visits, line, await Pictures.create(settings.watermark.text, settings.ffmpeg, log));
      loops.push(
        startLoop({ ...pause, name: "telling the cloud", everyMs: 500, job: (signal) => uploader.tell(signal) }),
        startLoop({ ...pause, name: "uploading", everyMs: 1000, job: (signal) => uploader.upload(signal) }),
      );
    }
    const api = buildApi(ctx, visits, line);
    return {
      api,
      ctx,
      async close() {
        await api.close();
        await Promise.all(loops.map((stop) => stop()));
        await pool.end();
      },
    };
  } catch (err) {
    await pool.end();
    throw err;
  }
}
