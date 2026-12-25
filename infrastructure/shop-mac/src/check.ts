import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { backupState, freeBytes, lastClosing, outerDisk, type BackupState } from "./backup.ts";
import { currentVersion, health, previousVersion } from "./install.ts";
import { jobState, JOBS } from "./launchd.ts";
import { isFolder, run, type Places } from "./places.ts";
import { filledIn } from "./secrets.ts";
import type { ShopSettings } from "./settings.ts";

/** "bad": the shop cannot work or can lose data. "warn": somebody should do something. "note": only good to know. */
export type Level = "ok" | "note" | "warn" | "bad";
export interface Line {
  level: Level;
  text: string;
}
const WORDS: Record<Level, string> = { ok: "ổn   ", note: "biết ", warn: "NHẮC ", bad: "LỖI  " };
export const print = (lines: Line[]) => lines.map((line) => `[${WORDS[line.level]}] ${line.text}`).join("\n");

const NAMES: Record<string, string> = {
  postgres: "Database", payment: "Tiền và vé", media: "Ảnh lên cloud", print: "In ảnh", gateway: "Cổng vào", backup: "Sao lưu", app: "App buồng",
};
const HOUR = 3_600_000;
const when = (iso: string) => new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });

export function backupLines(state: BackupState, now: Date, time: string, disk: string, diskThere: boolean): Line[] {
  const lines: Line[] = [];
  const { last, lastOuter, failure } = state;
  if (failure) lines.push({ level: "bad", text: `Lần sao lưu lúc ${when(failure.at)} bị lỗi: ${failure.message}` });
  if (!last) return [...lines, { level: "bad", text: "Chưa có bản sao lưu nào" }];
  // Half an hour after closing time, or after the start in the morning, is normal.
  const late = Date.parse(last.madeAt) < lastClosing(now, time).getTime() - 24 * HOUR;
  lines.push({ level: late ? "bad" : "ok", text: `Bản sao lưu mới nhất: ${when(last.madeAt)}, ${last.folder}` });
  for (const problem of last.problems) lines.push({ level: "bad", text: problem });
  if (last.place === "inner") {
    lines.push({
      level: "bad",
      text: `BẢN SAO LƯU MỚI NHẤT NẰM NGAY TRONG MÁY NÀY. Máy hư hay bị mất là mất hết. Cắm ổ "${disk}" vào, một phút sau máy tự chép ra. `
        + (lastOuter ? `Lần cuối chép ra ổ rời: ${when(lastOuter.madeAt)}` : "Chưa lần nào chép ra ổ rời"),
    });
  }
  if (!diskThere) lines.push({ level: "warn", text: `Chưa cắm ổ cứng rời tên "${disk}"` });
  return lines;
}

/** Ports of ours that listen on more than this Mac itself. From `lsof -F pn`. */
export function openPorts(lsof: string): number[] {
  const open = new Set<number>();
  for (const line of lsof.split("\n")) {
    const at = /^n(.*):(\d+)$/.exec(line);
    if (at && !/^(127\.0\.0\.1|\[::1\]|localhost)$/.test(at[1]!)) open.add(Number(at[2]));
  }
  return [...open].sort((a, b) => a - b);
}

/** Visits of the booth app that are older than allowed, or null when macOS does not let us look. */
export function oldVisits(folder: string, days: number, now: Date): number | null {
  try {
    const limit = now.getTime() - days * 24 * HOUR;
    // Named by the time they began: 2026-12-26_14-03-22_A1B2.
    return readdirSync(folder).filter((name) => {
      const at = /^(\d{4}-\d\d-\d\d)_(\d\d)-(\d\d)-(\d\d)_/.exec(name);
      return at !== null && new Date(`${at[1]}T${at[2]}:${at[3]}:${at[4]}`).getTime() < limit;
    }).length;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === "ENOENT" ? 0 : null;
  }
}

export async function check(places: Places, s: ShopSettings, now = new Date()): Promise<Line[]> {
  const lines: Line[] = [];
  const add = (level: Level, text: string) => void lines.push({ level, text });

  const version = currentVersion(places);
  if (!version) return [{ level: "bad", text: "Chưa cài. Chạy ./shop install trong thư mục bản cài" }];
  const previous = previousVersion(places);
  add("ok", `Bản đang chạy: ${version}${previous ? `. Quay về được bản ${previous}` : ""}`);

  const answer = await health();
  const hasApp = isFolder(path.join(places.current, "CumulusCorner.app"));
  for (const job of JOBS) {
    const state = jobState(job);
    if (job === "app" && !hasApp) add("warn", "Bản cài này không có app buồng");
    else if (!state.loaded) add("bad", `${NAMES[job]}: không được bật. Chạy ./shop start`);
    // The backup only runs for a moment every minute.
    else if (job === "backup") add("ok", `${NAMES[job]}: có hẹn giờ`);
    else if (state.pid === null) add("bad", `${NAMES[job]}: đang tắt hoặc cứ bật lên là hỏng. Coi ${path.join(places.logs, `${job}.log`)}`);
    else if (job in (answer?.services ?? {}) && answer?.services[job] !== "up") add("bad", `${NAMES[job]}: đang chạy mà không trả lời. Coi ${path.join(places.logs, `${job}.log`)}`);
    else if (job === "gateway" && !answer) add("bad", `${NAMES[job]}: đang chạy mà không trả lời`);
    else add("ok", `${NAMES[job]}: đang chạy${state.runs > 1 ? `, đã bật lại ${state.runs - 1} lần từ lúc mở máy` : ""}`);
  }
  if (hasApp && !existsSync(places.boothSettings)) add("bad", "App buồng chưa có cài đặt nên đang ở chế độ thử. Chạy lại ./shop install");

  const ours = new Set([8080, 7001, 7002, 7003, 7004, s.postgresPort]);
  const wrong = openPorts(run("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", "-F", "pn"]).out).filter((port) => ours.has(port) && port !== 8080);
  if (wrong.length > 0) add("bad", `Cổng ${wrong.join(", ")} đang mở ra mạng của tiệm, phải đóng lại`);
  else add("ok", "Chỉ cổng 8080 mở ra mạng của tiệm");

  lines.push(...backupLines(backupState(places), now, s.backup.time, s.backup.disk, outerDisk(s.backup.disk) !== null));

  const bank = filledIn(places.secret("payment.env"), ["PAYOS_CLIENT_ID", "SEPAY_API_TOKEN"]);
  if (bank.length === 0) add("note", `Chưa có khóa ngân hàng nên chỉ thu tiền mặt. Điền vào ${places.secret("payment.env")}`);
  if (filledIn(places.secret("media.env"), ["CLOUD_URL"]).length === 0) add("note", `Chưa có cloud nên ảnh số nằm chờ trong máy. Điền vào ${places.secret("media.env")}`);
  if (!s.booth.downloadPage) add("note", "Chưa có địa chỉ trang tải ảnh (booth.downloadPage) nên tờ in không có mã QR");

  const free = Math.round(freeBytes(places.base) / 1e9);
  add(free < 20 ? "bad" : "ok", `Ổ trong máy còn trống ${free} GB${free < 20 ? ", quá ít" : ""}`);
  const old = oldVisits(places.boothVisits, s.backup.keepPhotoDays, now);
  if (old === null) add("note", "macOS không cho Terminal coi ảnh trong app buồng, nên chưa đếm được ảnh quá hạn");
  else if (old > 0) add("warn", `App buồng còn giữ ảnh của ${old} lượt khách quá ${s.backup.keepPhotoDays} ngày. App chưa tự xóa được, phải xóa tay`);

  if (process.platform === "darwin") lines.push(...macLines(s));
  return lines;
}

/** Settings of macOS. Only read here: security and power are the owner's to change. */
function macLines(s: ShopSettings): Line[] {
  const lines: Line[] = [];
  const add = (level: Level, text: string) => void lines.push({ level, text });

  const locked = /FileVault is On/i.test(run("fdesetup", ["status"]).out);
  const autoLogin = run("defaults", ["read", "/Library/Preferences/com.apple.loginwindow", "autoLoginUser"]).out.trim();
  if (locked) add("ok", "FileVault đang bật. Mở máy phải gõ mật khẩu một lần, rồi mọi thứ tự chạy");
  else add("warn", `FileVault đang tắt: ai lấy được máy là coi được ảnh khách. ${autoLogin ? `Máy tự đăng nhập bằng "${autoLogin}"` : "Máy cũng không tự đăng nhập, nên mở máy vẫn phải gõ mật khẩu"}. Coi mục 11 của kế hoạch 15`);

  const power = run("pmset", ["-g", "custom"]).out;
  const value = (name: string) => new RegExp(`^\\s*${name}\\s+(\\d+)`, "m").exec(power)?.[1];
  if (value("sleep") !== undefined && value("sleep") !== "0") add("bad", "Máy sẽ tự ngủ giữa giờ. Chạy: sudo pmset -a sleep 0");
  if (value("autorestart") === "0") add("warn", "Có điện lại máy không tự mở. Chạy: sudo pmset -a autorestart 1");

  const disk = outerDisk(s.backup.disk);
  if (disk) {
    const info = run("diskutil", ["info", disk]).out;
    if (!/^\s*(FileVault|Encrypted):\s+Yes/m.test(info)) add("warn", `Ổ "${s.backup.disk}" chưa có mật khẩu: ai cầm được ổ là coi được ảnh khách và khóa của tiệm`);
    const free = Math.round(freeBytes(disk) / 1e9);
    if (free < 20) add("bad", `Ổ "${s.backup.disk}" chỉ còn trống ${free} GB`);
  }

  const queues = run("lpstat", ["-v"]).out;
  const printers = (s.print.printers ?? []) as { name?: string; address?: string }[];
  for (const printer of printers) {
    const queue = /\/printers\/([^/]+)$/.exec(printer.address ?? "")?.[1];
    if (queue && !new RegExp(`\\b${queue}\\b`).test(queues)) add("bad", `macOS chưa có máy in tên ${queue} (${printer.name})`);
  }

  if (/enabled/i.test(run("/usr/libexec/ApplicationFirewall/socketfilterfw", ["--getglobalstate"]).out)) {
    add("note", "Tường lửa của macOS đang bật. Máy khác không vào được bảng nhân viên thì cho phép cumulus-gateway nhận kết nối");
  }
  if (run("defaults", ["read", "/Library/Preferences/com.apple.SoftwareUpdate", "AutomaticallyInstallMacOSUpdates"]).out.trim() !== "0") {
    add("warn", "macOS có thể tự cập nhật rồi khởi động lại giữa giờ. Tắt trong System Settings, General, Software Update");
  }
  return lines;
}
