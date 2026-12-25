import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { backup, backupState, nights, type Night } from "../src/backup.ts";
import { readJson, writeJson, type Places } from "../src/places.ts";
import { Postgres } from "../src/postgres.ts";
import { allNights, findNight, restore, takeSettings, type Shop } from "../src/restore.ts";
import { makeSecrets } from "../src/secrets.ts";
import { makeShopSettings, type ShopSettings } from "../src/settings.ts";
import { DAY, put, scratch, scratchShop } from "./helpers.ts";

const url = new URL(process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5432/postgres");
const bin = process.env.CUMULUS_POSTGRES_BIN ?? (process.platform === "darwin" ? "/opt/homebrew/opt/postgresql@16/bin" : "/usr/lib/postgresql/16/bin");
const repo = path.resolve(import.meta.dirname, "../../..");
const now = new Date("2026-12-26T21:30:05");
const later = (days: number) => new Date(now.getTime() + days * DAY);

interface World {
  places: Places;
  s: ShopSettings;
  pg: Postgres;
  disk: string;
  shop: Shop & { calls: string[] };
  rows(): string;
}

/** A shop with the real tables, two orders, a photo waiting for the cloud and one visit in the booth app. */
async function openShop(t: TestContext): Promise<World> {
  const places = scratchShop(t);
  const id = randomBytes(4).toString("hex");
  const pg = new Postgres(bin, {
    PGHOST: url.hostname, PGPORT: url.port || "5432", PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
  }, `shopmac_${id}`, `shopmac_app_${id}`);
  pg.sql("postgres", `CREATE ROLE ${pg.role}`);
  t.after(() => {
    for (const database of pg.databases()) if (database.startsWith(pg.database)) pg.drop(database);
    pg.sql("postgres", `DROP ROLE ${pg.role}`);
  });
  pg.create(pg.database);
  const tables = (dir: string) => readdirSync(path.join(repo, dir)).sort().map((file) => readFileSync(path.join(repo, dir, file), "utf8"));
  pg.sql(pg.database, [
    `SET ROLE ${pg.role}`,
    ...tables("services/core-services/payment/migrations"),
    "CREATE SCHEMA media", ...tables("services/media-offload-services/cloud-uploader/migrations"),
    "CREATE SCHEMA print", ...tables("services/core-services/print-worker/internal/queue/migrations"),
    `INSERT INTO media.visits (id, shop_code, code, booth_number, package_id, digital_included, lang, shot_at, created_at, files_deleted_at) VALUES
      ('here', 'DL01', 'code-1', 1, 'basic', true, 'vi', now(), now(), NULL), ('gone', 'DL01', 'code-2', 1, 'basic', true, 'vi', now(), now(), now())`,
    "INSERT INTO media.files (visit_id, name, bytes) VALUES ('here', 'photo-1.jpg', 5)",
    "INSERT INTO print.printers (id, sheets_left) VALUES ('l8050-1', 17)",
  ].join(";\n"));
  writeFileSync(places.settings, JSON.stringify({ shop: { code: "DL01" } }));
  makeSecrets(places);
  put(path.join(places.data("media"), "visits/here/original/photo-1.jpg"), "photo", now);
  put(path.join(places.data("media"), "visits/here/preview/photo-1.jpg.jpg"), "small", now);
  put(path.join(places.data("media"), "visits/gone/original/photo-1.jpg"), "sent already", now);
  put(path.join(places.boothVisits, "2026-12-26_14-03-22_A1B2/photo-1.heic"), "booth photo", now);
  put(path.join(places.boothVisits, "2026-12-26_14-03-22_A1B2/sheet-1.png"), "sheet", now);

  // Another file system stands for the outer disk.
  const volumes = scratch(t);
  const disk = mkdtempSync("/dev/shm/shop-mac-");
  t.after(() => rmSync(disk, { recursive: true, force: true }));
  symlinkSync(disk, path.join(volumes, "CumulusBackup"));
  process.env.CUMULUS_VOLUMES = volumes;

  const calls: string[] = [];
  const shop = { calls, stop: async () => void calls.push("stop"), start: async () => void calls.push("start"), healthy: async () => void calls.push("healthy") };
  return { places, s: makeShopSettings({}), pg, disk, shop, rows: () => JSON.stringify(pg.counts(pg.database)) };
}

const skip = process.platform === "linux" ? false : "the Mac runs test/whole-shop.ts";

test("backup, lose everything, restore", { skip }, async (t) => {
  const { places, s, pg, disk, shop, rows } = await openShop(t);
  const before = rows();
  const good = await backup(places, s, pg, { now, byHand: false });
  assert.equal(good.place, "outer");
  assert.deepEqual(good.problems, []);
  assert.deepEqual(backupState(places).last, good);
  assert.equal(good.folder, path.join(process.env.CUMULUS_VOLUMES!, "CumulusBackup/cumulus-DL01/nights/2026-12-26_21-30-05"));
  assert.ok(!existsSync(path.join(disk, "cumulus-DL01/photos/media/here/preview")), "can be made again");
  const night = readJson<Night>(path.join(good.folder, "backup.json"))!;
  assert.equal(night.rows["media.visits"], 2);
  assert.equal(night.rows["print.printers"], 1);

  pg.sql(pg.database, "DELETE FROM media.visits; DELETE FROM print.printers; CREATE TABLE extra (a int)");
  rmSync(places.boothVisits, { recursive: true });
  rmSync(places.data("media"), { recursive: true });
  const done = await restore(places, s, pg, shop, findNight(places, s, "latest"), later(1));
  assert.equal(rows(), before);
  assert.equal(readFileSync(path.join(places.boothVisits, "2026-12-26_14-03-22_A1B2/photo-1.heic"), "utf8"), "booth photo");
  assert.equal(readFileSync(path.join(places.data("media"), "visits/here/original/photo-1.jpg"), "utf8"), "photo");
  assert.ok(!existsSync(path.join(places.data("media"), "visits/gone")), "was deleted on purpose and stays deleted");
  assert.ok(pg.has(done.before!), "the database of before is still there");
  assert.equal(pg.sql(pg.database, "SELECT pg_get_userbyid(relowner) FROM pg_class WHERE relname = 'orders'")[0]![0], pg.role);
  assert.deepEqual(shop.calls.slice(0, 3), ["stop", "start", "healthy"]);
  assert.deepEqual(pg.databases().filter((name) => /_(check|restoring)$/.test(name) && name.startsWith(pg.database)), []);

  await backup(places, s, pg, { now: later(20), byHand: true });
  assert.ok(!pg.has(done.before!), "and goes after some time");
});

test("a shop that does not come up after a restore gets its old database back", { skip }, async (t) => {
  const { places, s, pg, shop, rows } = await openShop(t);
  await backup(places, s, pg, { now, byHand: false });
  pg.sql(pg.database, "CREATE TABLE newer (a int)");
  const before = rows();
  shop.healthy = async () => { throw new Error("payment is down"); };
  await assert.rejects(restore(places, s, pg, shop, findNight(places, s, "latest"), later(1)), /payment is down/);
  assert.equal(rows(), before);
  assert.equal(shop.calls.at(-1), "start");
});

test("a damaged dump is refused before anything stops", { skip }, async (t) => {
  const { places, s, pg, shop } = await openShop(t);
  const { folder } = await backup(places, s, pg, { now, byHand: false });
  appendFileSync(path.join(folder, "database.dump"), "x");
  await assert.rejects(restore(places, s, pg, shop, findNight(places, s, "latest")), /hỏng/);
  await assert.rejects(restore(places, makeShopSettings({ shop: { code: "DL02" } }), pg, shop, findNight(places, s, folder)), /tiệm DL01/);
  assert.deepEqual(shop.calls, []);
  assert.throws(() => findNight(places, s, "2020-01-01_00-00-00"), /Không có bản sao lưu/);
});

test("the automatic backup never covers up a database that lost everything", { skip }, async (t) => {
  const { places, s, pg } = await openShop(t);
  const { folder } = await backup(places, s, pg, { now, byHand: false });
  const file = path.join(folder, "backup.json");
  writeJson(file, { ...readJson<Night>(file)!, cluster: "1" });
  await assert.rejects(backup(places, s, pg, { now: later(1), byHand: false }), /mới tạo/);
  assert.match(backupState(places).failure!.message, /mới tạo/);
  assert.equal(allNights(places, s).length, 1);
  await backup(places, s, pg, { now: later(1), byHand: true });
  assert.equal(backupState(places).failure, null);
  assert.equal(allNights(places, s).length, 2);
});

test("a backup that fails leaves nothing behind and the older ones alone", { skip }, async (t) => {
  const { places, s, pg, disk } = await openShop(t);
  await backup(places, s, pg, { now, byHand: false });
  rmSync(places.settings);
  await assert.rejects(backup(places, s, pg, { now: later(1), byHand: false }));
  assert.deepEqual(readdirSync(path.join(disk, "cumulus-DL01/nights")), ["2026-12-26_21-30-05"]);
  assert.equal(backupState(places).last!.madeAt, now.toISOString());
  assert.ok(backupState(places).failure);
});

test("old nights go after 14 days, photos 30 days after the shot, on both disks", { skip }, async (t) => {
  const { places, s, pg, disk } = await openShop(t);
  const outer = process.env.CUMULUS_VOLUMES!;
  process.env.CUMULUS_VOLUMES = scratch(t);
  assert.equal((await backup(places, s, pg, { now, byHand: false })).place, "inner");
  process.env.CUMULUS_VOLUMES = outer;
  for (const day of [1, 2, 3, 10]) await backup(places, s, pg, { now: later(day), byHand: false });
  const root = path.join(disk, "cumulus-DL01");
  const kept = () => nights(root).map((n) => Math.round((Date.parse(n.night.madeAt) - now.getTime()) / DAY));
  assert.deepEqual(kept(), [10, 3, 2, 1]);
  await backup(places, s, pg, { now: later(16), byHand: false });
  assert.deepEqual(kept(), [16, 10, 3, 2]);
  assert.ok(existsSync(path.join(root, "photos/booth/2026-12-26_14-03-22_A1B2")));
  await backup(places, s, pg, { now: later(31), byHand: false });
  assert.deepEqual(kept(), [31, 16, 10], "three stay, however old");
  for (const place of [root, places.innerBackup]) {
    for (const kind of ["booth", "media"]) assert.deepEqual(readdirSync(path.join(place, "photos", kind)), [], `${place} ${kind}`);
  }
});

test("a new Mac takes the settings and keys of the old one", { skip }, async (t) => {
  const { places, s, pg } = await openShop(t);
  const { folder } = await backup(places, s, pg, { now, byHand: false });
  const other = scratchShop(t);
  takeSettings(other, folder);
  assert.equal(readFileSync(other.secret("database-password"), "utf8"), readFileSync(places.secret("database-password"), "utf8"));
  assert.throws(() => takeSettings(other, folder), /đã có/);
});
