import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import { aside, backupRoot, nights, sha256, type Night } from "./backup.ts";
import { readJson, Stop, type Places } from "./places.ts";
import { bringBack, type Copied } from "./photos.ts";
import type { Counts, Postgres } from "./postgres.ts";
import type { ShopSettings } from "./settings.ts";

export interface Found {
  name: string;
  folder: string;
  /** Holds `nights` and `photos`. */
  root: string;
  night: Night;
}

/** Every night on the outer and on the inner disk, newest first. */
export function allNights(places: Places, s: ShopSettings): Found[] {
  const roots = [backupRoot(places, s, "outer"), places.innerBackup].filter((root) => root !== null);
  return roots.flatMap((root) => nights(root).map((n) => ({ ...n, root }))).sort((a, b) => (a.name < b.name ? 1 : -1));
}

/** `which` is "latest", a name from the list, or the folder of a night. */
export function findNight(places: Places, s: ShopSettings, which: string): Found {
  if (existsSync(path.join(which, "backup.json"))) {
    const folder = path.resolve(which);
    return { name: path.basename(folder), folder, root: path.resolve(folder, "../.."), night: readJson<Night>(path.join(folder, "backup.json"))! };
  }
  const all = allNights(places, s);
  const found = which === "latest" ? all[0] : all.find((n) => n.name === which);
  if (!found) throw new Stop(all.length === 0 ? "Không tìm thấy bản sao lưu nào. Đã cắm ổ cứng rời chưa?" : `Không có bản sao lưu "${which}". Chạy ./shop restore để coi danh sách.`);
  return found;
}

const same = (a: Counts, b: Counts) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

/** The programs of the shop, so a test can do without them. */
export interface Shop {
  stop(): Promise<void>;
  start(): Promise<void>;
  /** Throws when not every service answers. */
  healthy(): Promise<void>;
}

export interface Restored {
  rows: Counts;
  booth: Copied;
  media: Copied;
  /** Where the database of before is, or null when there was none. */
  before: string | null;
}

/**
 * The database of that night replaces the one of now, and photos the shop no longer has come back. The backup is loaded
 * and counted beside the running shop first; only the switch needs the shop to stand still. The database of now is put
 * aside, not deleted.
 */
export async function restore(places: Places, s: ShopSettings, pg: Postgres, shop: Shop, from: Found, now = new Date()): Promise<Restored> {
  const { night } = from;
  if (night.format !== 1) throw new Stop("Bản sao lưu này do một phiên bản mới hơn tạo ra.");
  if (night.shop !== s.shop.code) throw new Stop(`Bản sao lưu này của tiệm ${night.shop}, máy này là tiệm ${s.shop.code}.`);
  const dump = path.join(from.folder, "database.dump");
  if ((await sha256(dump)) !== night.dumpSha256) throw new Stop(`Tệp ${dump} đã bị hỏng. Chọn bản khác.`);

  const fresh = `${pg.database}_restoring`;
  pg.drop(fresh);
  pg.create(fresh);
  try {
    pg.load(dump, fresh);
    const rows = pg.counts(fresh);
    if (!same(rows, night.rows)) throw new Error("the restored database does not have the rows the backup had");
    // Photos that reached the cloud were deleted here on purpose; nothing would ever clean them up again.
    const expected = new Set(
      "media.visits" in rows ? pg.sql(fresh, "SELECT id FROM media.visits WHERE files_deleted_at IS NULL").map((row) => row[0]!) : [],
    );

    await shop.stop();
    const options = { days: s.backup.keepPhotoDays, now };
    const booth = await bringBack(path.join(from.root, "photos", "booth"), places.boothVisits, { ...options, wanted: () => true });
    const media = await bringBack(path.join(from.root, "photos", "media"), path.join(places.data("media"), "visits"), {
      ...options, wanted: (visit) => expected.has(visit),
    });
    const before = pg.has(pg.database) ? aside(pg.database, now) : null;
    if (before) pg.rename(pg.database, before);
    pg.rename(fresh, pg.database);
    try {
      await shop.start();
      await shop.healthy();
    } catch (err) {
      await shop.stop();
      pg.rename(pg.database, fresh);
      if (before) pg.rename(before, pg.database);
      throw err;
    }
    return { rows, booth, media, before };
  } finally {
    pg.drop(fresh);
    // After a failure the shop goes on as it was.
    await shop.start();
  }
}

/** For a new Mac: settings and keys of the old one, before the first install. The iPads and the staff board keep working. */
export function takeSettings(places: Places, night: string): void {
  const kept = path.join(night, "settings");
  if (!existsSync(path.join(kept, "shop.json"))) throw new Stop(`Không thấy cài đặt trong ${night}`);
  if (existsSync(places.settings)) throw new Stop(`Máy này đã có ${places.settings}, không lấy cài đặt khác đè lên.`);
  places.prepare();
  cpSync(path.join(kept, "secrets"), places.secrets, { recursive: true });
  // Last, so a copy that broke off can simply be started again.
  cpSync(path.join(kept, "shop.json"), places.settings);
}
