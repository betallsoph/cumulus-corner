import path from "node:path";
import { alone, backup, backupState, Busy, outerDisk, shiftClosed, trimLogs, whyDue } from "./backup.ts";
import { check, print } from "./check.ts";
import { install, rollback, theShop } from "./install.ts";
import { startJobs, stopJobs } from "./launchd.ts";
import { Places, Stop } from "./places.ts";
import { Postgres } from "./postgres.ts";
import { allNights, findNight, restore, takeSettings } from "./restore.ts";
import { makeLink } from "./secrets.ts";
import { findTools, loadShopSettings } from "./settings.ts";

const HELP = `Cách dùng:
  ./shop install                      cài lần đầu, lên bản mới, hoặc áp dụng thay đổi trong shop.json và các khóa
  ./shop install --from <thư mục>     cài lên máy mới, lấy cài đặt và khóa từ một bản sao lưu
  ./shop rollback [bản]               quay về bản trước
  ./shop check                        coi tình trạng
  ./shop backup                       sao lưu ngay
  ./shop restore                      coi danh sách bản sao lưu
  ./shop restore latest               lấy lại dữ liệu từ bản mới nhất, hoặc ghi tên một bản trong danh sách
  ./shop stop, ./shop start           tắt, bật mọi thứ
  ./shop link pos-ipad "iPad cửa 1"   làm link mở trang cho một máy mới (pos-ipad hoặc staff-pc)`;

const places = new Places(process.env.CUMULUS_SHOP!);
/** The release this very script is in. */
const here = path.resolve(import.meta.dirname, "../..");
const [command, ...args] = process.argv.slice(2);

const server = () => {
  const s = loadShopSettings(places);
  return { s, pg: Postgres.of(places, s, findTools()) };
};
const settled = async () => {
  const { s, pg } = server();
  const good = await backup(places, s, pg, { byHand: true });
  console.log(`Đã sao lưu trong ${good.seconds} giây: ${good.folder}`);
  for (const problem of good.problems) console.log(problem);
  if (good.place === "inner") console.log(`CHƯA CÓ Ổ CỨNG RỜI: bản này nằm ngay trong máy. Cắm ổ "${s.backup.disk}" rồi chạy lại.`);
  return good;
};

const commands: Record<string, () => Promise<number | void>> = {
  async install() {
    if (process.platform !== "darwin" && !process.env.CUMULUS_TEST) throw new Stop("Bản cài này chỉ chạy trên máy Mac.");
    if (args[0] === "--from") {
      if (!args[1]) throw new Stop("Ghi thêm thư mục của một bản sao lưu, ví dụ /Volumes/CumulusBackup/cumulus-DL01/nights/2026-12-26_21-30-05");
      takeSettings(places, args[1]);
    }
    places.prepare();
    await alone(places, () => install(places, here));
  },

  async rollback() {
    return rollback(places, args[0]);
  },

  async check() {
    const lines = await check(places, loadShopSettings(places));
    console.log(print(lines));
    return lines.some((line) => line.level === "bad") ? 1 : 0;
  },

  async backup() {
    const good = await alone(places, settled);
    if (good.problems.length > 0) return 1;
    console.log("Xong.");
  },

  async restore() {
    const { s, pg } = server();
    if (!args[0]) {
      const all = allNights(places, s);
      if (all.length === 0) throw new Stop("Không tìm thấy bản sao lưu nào. Đã cắm ổ cứng rời chưa?");
      for (const { name, root, night } of all) {
        console.log(`${name}  ${root === places.innerBackup ? "trong máy" : "ổ rời"}  bản ${night.version}  ${night.rows["public.orders"] ?? 0} đơn`);
      }
      return;
    }
    await alone(places, async () => {
      if (!pg.isUp()) throw new Stop("Database chưa chạy. Chạy ./shop install trước.");
      const from = findNight(places, s, args[0]!);
      console.log(`Đang lấy lại dữ liệu từ ${from.folder}`);
      const done = await restore(places, s, pg, theShop(places), from);
      console.log(`Đã lấy lại ${done.rows["public.orders"] ?? 0} đơn, ${done.booth.files} tệp ảnh của app buồng, ${done.media.files} tệp ảnh chờ lên cloud.`);
      if (done.before) console.log(`Database trước đó còn cất với tên ${done.before}, tự xóa sau ${s.backup.keepDays} ngày.`);
      await settled();
    });
  },

  async stop() {
    await stopJobs();
    console.log("Đã tắt hết. Bật lại: ./shop start, hoặc khởi động lại máy.");
  },

  async start() {
    await startJobs(places);
    console.log("Đã bật. Coi tình trạng: ./shop check");
  },

  async link() {
    if (args.length !== 2) throw new Stop('Ví dụ: ./shop link pos-ipad "iPad cửa 1"');
    const file = makeLink(places, loadShopSettings(places), path.join(places.current, "bin", "cumulus-gateway"), args[0]!, args[1]!);
    console.log(`Link nằm trong tệp ${file}`);
  },

  /** Started by launchd every minute. */
  async minute() {
    trimLogs(places.logs);
    const { s, pg } = server();
    const due = whyDue({
      now: new Date(), time: s.backup.time, state: backupState(places), shiftClosed: shiftClosed(places), outerThere: outerDisk(s.backup.disk) !== null,
    });
    if (!due) return;
    console.log(`${new Date().toISOString()} backup: ${due}`);
    try {
      const good = await alone(places, () => backup(places, s, pg, { byHand: false }));
      console.log(`${new Date().toISOString()} saved ${good.folder} in ${good.seconds} s${good.problems.map((p) => `; ${p}`).join("")}`);
    } catch (err) {
      // Somebody works on the shop right now; the next minute asks again.
      if (!(err instanceof Busy)) throw err;
    }
  },
};

const job = commands[command ?? ""];
if (!job) {
  console.log(HELP);
  process.exit(command ? 2 : 0);
}
try {
  process.exitCode = (await job()) ?? 0;
} catch (err) {
  console.error(err instanceof Stop ? err.message : err);
  process.exitCode = 1;
}
