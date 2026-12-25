import type { FastifyBaseLogger } from "fastify";
import type { Catalog } from "./catalog.ts";
import type { Pool } from "./db.ts";
import type { Live } from "./live.ts";
import type { QrDesk } from "./qr.ts";
import type { Settings } from "./settings.ts";
import type { Clock } from "./time.ts";

export interface Ctx {
  settings: Settings;
  catalog: Catalog;
  pool: Pool;
  clock: Clock;
  live: Live;
  qr: QrDesk;
  log: FastifyBaseLogger;
}
