import { createApp } from "./app.ts";
import { loadSettings } from "./settings.ts";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required, see .env.example`);
  return value;
}

const listen = process.env.MEDIA_LISTEN || "127.0.0.1:7005";
const cut = listen.lastIndexOf(":");
const port = Number(listen.slice(cut + 1));
if (cut < 1 || !Number.isInteger(port) || port < 1 || port > 65_535) throw new Error("MEDIA_LISTEN must look like 127.0.0.1:7005");

const url = process.env.CLOUD_URL || "";
const key = process.env.CLOUD_SHOP_KEY || "";
if (Boolean(url) !== Boolean(key)) throw new Error("CLOUD_URL and CLOUD_SHOP_KEY belong together: set both or none");
if (url && !/^https:\/\//.test(url) && process.env.NODE_ENV === "production") throw new Error("CLOUD_URL must start with https://");

const app = await createApp({
  settings: loadSettings(process.env.MEDIA_SETTINGS || undefined),
  databaseUrl: required("DATABASE_URL"),
  dir: required("MEDIA_DIR"),
  cloud: url ? { url, key } : null,
});
await app.api.listen({ host: listen.slice(0, cut), port });
if (!url) app.ctx.log.warn("no cloud is set, so photos are only saved here");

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
