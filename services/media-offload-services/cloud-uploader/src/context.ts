import type { FastifyBaseLogger } from "fastify";
import type { Pool } from "./db.ts";
import type { Disk } from "./disk.ts";
import type { Quiet } from "./quiet.ts";
import type { Settings } from "./settings.ts";

export interface Ctx {
  settings: Settings;
  pool: Pool;
  disk: Disk;
  quiet: Quiet;
  log: FastifyBaseLogger;
}
