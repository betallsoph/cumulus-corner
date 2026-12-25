import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { readJson, Stop, type Places } from "./places.ts";

type Json = Record<string, unknown>;

export const DATABASE = "cumulus";
/** The role of the services. It owns the tables but does not run the server. */
export const ROLE = "cumulus_app";

/** shop.json: what differs from one shop to the next. No secrets in here. */
export interface ShopSettings {
  shop: { code: string; name: string; orderCodePrefix: string };
  booth: {
    number: number;
    /** Start of the address in the QR code on every print. Null until the shop has its own domain. */
    downloadPage: string | null;
  };
  backup: {
    /** Name of the outer disk, as Finder shows it. */
    disk: string;
    /** Closing time. A backup missed at night is made after the next start. */
    time: string;
    /** Days a copy of the database is kept. */
    keepDays: number;
    /** Days after the shot until a customer's photos leave the backup. */
    keepPhotoDays: number;
  };
  /** Port of PostgreSQL, only to be changed when another one runs on this Mac. */
  postgresPort: number;
  /** The rest goes to each service as it is, which checks it at its start. */
  payment: Json;
  media: Json;
  print: Json;
}

const defaults: ShopSettings = {
  shop: { code: "DL01", name: "Cumulus Corner Đà Lạt", orderCodePrefix: "DL1" },
  booth: { number: 1, downloadPage: null },
  backup: { disk: "CumulusBackup", time: "21:30", keepDays: 14, keepPhotoDays: 30 },
  postgresPort: 5432,
  payment: {},
  media: {},
  print: {},
};

/** What the installer fills in, so nobody can set it in two places. */
const OURS = {
  payment: ["shop", "boothDevices", "backup"],
  media: ["shop", "boothDevices", "ffmpeg"],
  print: ["listen", "boothDevices", "pictureDir", "cupsSocket"],
} as const;

const isGroup = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

export function makeShopSettings(file: unknown): ShopSettings {
  const fail = (message: string): never => {
    throw new Stop(`shop.json: ${message}`);
  };
  if (!isGroup(file)) return fail("phải là một nhóm { ... }");
  const s = structuredClone(defaults) as unknown as Record<string, Json | number>;
  for (const [key, value] of Object.entries(file)) {
    if (!(key in s)) fail(`không có mục nào tên "${key}"`);
    if (key === "postgresPort") {
      s[key] = value as number;
      continue;
    }
    if (!isGroup(value)) return fail(`"${key}" phải là một nhóm { ... }`);
    if (key in OURS) {
      for (const taken of OURS[key as keyof typeof OURS]) {
        if (taken in value) fail(`"${key}.${taken}" do máy tự điền, xóa dòng đó đi`);
      }
      s[key] = value;
      continue;
    }
    const group = s[key] as Json;
    for (const [name, inner] of Object.entries(value)) {
      if (!(name in group)) fail(`không có mục nào tên "${key}.${name}"`);
      group[name] = inner;
    }
  }
  const out = s as unknown as ShopSettings;
  if (!/^[A-Za-z0-9_-]+$/.test(out.shop.code)) fail("shop.code chỉ có chữ không dấu và số");
  if (typeof out.shop.name !== "string" || !out.shop.name.trim()) fail("shop.name không được trống");
  if (!Number.isInteger(out.booth.number) || out.booth.number < 1) fail("booth.number là số buồng, từ 1");
  const page = out.booth.downloadPage;
  if (page !== null && !(typeof page === "string" && /^https:\/\/[^\s/]+/.test(page))) fail("booth.downloadPage phải bắt đầu bằng https://, hoặc null");
  if (typeof out.backup.disk !== "string" || !out.backup.disk || out.backup.disk.includes("/")) fail("backup.disk là tên ổ cứng rời như thấy trong Finder");
  if (typeof out.backup.time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(out.backup.time)) fail('backup.time phải giống "21:30"');
  for (const name of ["keepDays", "keepPhotoDays"] as const) {
    if (!Number.isInteger(out.backup[name]) || out.backup[name] < 1) fail(`backup.${name} là số ngày, từ 1`);
  }
  if (!Number.isInteger(out.postgresPort) || out.postgresPort < 1024 || out.postgresPort > 65_535) fail("postgresPort phải từ 1024 tới 65535");
  return out;
}

export function loadShopSettings(places: Places): ShopSettings {
  const file = readJson<unknown>(places.settings);
  if (file === null) throw new Stop(`Chưa có ${places.settings}. Chạy ./shop install trước.`);
  return makeShopSettings(file);
}

/** Programs that are not part of a release. The owner installs them with Homebrew. */
export interface Tools {
  node: string;
  postgresBin: string;
  ffmpeg: string | null;
}

const BREW = "/opt/homebrew";
export const BREW_COMMAND = "brew install postgresql@16 node@22 ffmpeg";

export function findTools(env: NodeJS.ProcessEnv = process.env): Tools {
  const postgresBin = env.CUMULUS_POSTGRES_BIN ?? `${BREW}/opt/postgresql@16/bin`;
  if (!existsSync(path.join(postgresBin, "postgres"))) throw new Stop(`Máy chưa có PostgreSQL 16. Mở Terminal, chạy: ${BREW_COMMAND}`);
  const ffmpeg = [`${BREW}/bin/ffmpeg`, "/usr/bin/ffmpeg"].find((file) => existsSync(file)) ?? null;
  // The way `shop` found it: a path that stays the same when Homebrew brings a newer version.
  return { node: env.CUMULUS_NODE ?? process.execPath, postgresBin, ffmpeg };
}

export interface Booth {
  deviceId: string;
  deviceKey: string;
}

/** The settings files of all services for one release, by file name. */
export function renderConfig(places: Places, s: ShopSettings, tools: Tools, booth: Booth, release: string): Map<string, string> {
  const boothDevices = { [booth.deviceId]: s.booth.number };
  const gateway = JSON.parse(readFileSync(path.join(release, "gateway.example.json"), "utf8")) as Json;
  const files: Record<string, unknown> = {
    "gateway.json": {
      ...gateway,
      // The only door to the shop's network. All other services listen on 127.0.0.1.
      listen: "0.0.0.0:8080",
      shopId: s.shop.code,
      deviceFile: places.secret("devices.json"),
      static: { posDir: path.join(release, "pages", "pos"), staffDir: path.join(release, "pages", "staff") },
    },
    "payment.json": {
      ...s.payment,
      shop: s.shop,
      boothDevices,
      // A copy after every closed shift. It also tells the nightly backup that a shift has ended.
      backup: { dir: places.data("shift-dumps"), keepDays: s.backup.keepDays, pgDump: path.join(tools.postgresBin, "pg_dump") },
    },
    "media.json": { ...s.media, shop: { code: s.shop.code }, boothDevices, ffmpeg: tools.ffmpeg },
    "print.json": {
      ...s.print,
      listen: "127.0.0.1:7004",
      boothDevices,
      pictureDir: places.data("print-pictures"),
      cupsSocket: process.platform === "darwin" ? "/private/var/run/cupsd" : "/run/cups/cups.sock",
    },
  };
  const out = new Map(Object.entries(files).map(([name, value]) => [name, `${JSON.stringify(value, null, 2)}\n`]));
  out.set("postgres.conf", postgresConf(places, s));
  out.set("pg_hba.conf", postgresAccess());
  out.set("tools.env", [`NODE='${tools.node}'`, `POSTGRES_BIN='${tools.postgresBin}'`, `POSTGRES_PORT=${s.postgresPort}`, ""].join("\n"));
  return out;
}

function postgresConf(places: Places, s: ShopSettings): string {
  return [
    "# Written by the installer. PostgreSQL reads this file, not the one in its data folder.",
    "listen_addresses = '127.0.0.1'",
    `port = ${s.postgresPort}`,
    `unix_socket_directories = '${places.run}'`,
    "unix_socket_permissions = 0700",
    "password_encryption = 'scram-sha-256'",
    "max_connections = 50",
    "shared_buffers = '256MB'",
    // On macOS a plain fsync may leave the last writes in the disk's own memory, where a power cut loses them.
    ...(process.platform === "darwin" ? ["wal_sync_method = 'fsync_writethrough'"] : []),
    "log_line_prefix = '%m [%p] '",
    "log_timezone = 'Asia/Ho_Chi_Minh'",
    // Statements and details carry ticket codes and phone numbers, which do not belong in a log.
    "log_min_error_statement = 'panic'",
    "log_error_verbosity = 'terse'",
    "log_parameter_max_length_on_error = 0",
    "",
  ].join("\n");
}

function postgresAccess(): string {
  return [
    "# Written by the installer.",
    "# The user who runs the shop looks after the server through the socket, no password needed.",
    "local all all peer",
    "# The services: one database, one role, with the password from secrets/database-password.",
    `host ${DATABASE} ${ROLE} 127.0.0.1/32 scram-sha-256`,
    "",
  ].join("\n");
}
