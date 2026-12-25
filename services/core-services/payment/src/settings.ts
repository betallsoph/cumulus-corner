import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { clockMinutes } from "./time.ts";
import type { BankAccount } from "./vietqr.ts";

/** Everything the shop may want to change without touching code. Secrets stay in environment variables. */
export interface Settings {
  shop: {
    code: string;
    name: string;
    /** Shop part of every order code, so codes stay unique across a chain: "DL1" gives "DL1-417". */
    orderCodePrefix: string;
  };
  bank: {
    /** Turns the QR payment way on or off. */
    enabled: boolean;
    /** The account SePay watches. payOS puts its own account into the code. */
    account: BankAccount;
    /** Which provider is tried first. Only the ones with keys in the environment take part. */
    order: string[];
    /** How long a provider may take to make a QR code. The iPad gives up after 8 seconds in all. */
    timeoutSeconds: number;
    /** A provider that failed is skipped this long. */
    restSeconds: number;
    /** How often to ask about a code that brought no money yet. */
    askSeconds: number;
    /** payOS wants a web address for browsers. Nobody opens it from the iPad. */
    returnUrl: string;
  };
  times: {
    qrMinutes: number;
    orderKeepMinutes: number;
    ticketMinutes: number;
    addonKeepMinutes: number;
    /** A booth that lost the network may send the same code again within this time. */
    redeemResendSeconds: number;
    deviceOfflineSeconds: number;
    /** An iPad without a name in deviceNames leaves the staff board after this long without a sign of life. */
    deviceForgetMinutes: number;
    pingSeconds: number;
  };
  codeGuard: { maxWrong: number; lockMinutes: number };
  /** Used when a package does not set its own limit. */
  defaultMaxPeople: number;
  discrepancyThresholdVnd: number;
  reportRecipients: string[];
  /** Device id from the gateway to booth number. */
  boothDevices: Record<string, number>;
  /** Device id to the name shown on the staff board. iPads named here are always listed, also when they are off. */
  deviceNames: Record<string, string>;
  checklists: {
    /** When the shop opens and closes, as the clock on the wall shows it. */
    opensAt: string;
    closesAt: string;
    /** How long before closing time the board reminds staff of the closing list. */
    closingMinutesBefore: number;
    /** Before this hour it is still the evening before: some shops close after midnight. */
    newDayAt: string;
    /** How long one check may wait for an answer. The board itself gives up after 8 seconds. */
    timeoutSeconds: number;
    /** The internet and the bank are not asked again within this time. */
    outsideKeepSeconds: number;
    /** Customers may stay this much longer than their package before the booth counts as empty. */
    boothExtraMinutes: number;
    minFreeDiskGb: number;
    /** Any folder on the disk that holds the photos. Null means the disk this service runs from. */
    diskPath: string | null;
    /** Small addresses that answer 200 or 204. One answer means that the internet works. */
    internetUrls: string[];
  };
  /** Where the other services of the shop listen. Null means that this shop does not have it. */
  services: { print: string | null; media: string | null };
  /** `dir` null turns backups off. */
  backup: { dir: string | null; keepDays: number; pgDump: string };
  /** Price lists. Null means the files in shared-contracts/data. */
  catalog: { packagesFile: string | null; addonsFile: string | null };
}

export const defaultSettings: Settings = {
  shop: { code: "DL01", name: "Cumulus Corner Đà Lạt", orderCodePrefix: "DL1" },
  bank: {
    enabled: true,
    account: { bin: "970422", accountNumber: "0000000000" },
    order: ["payos", "sepay"],
    timeoutSeconds: 4,
    restSeconds: 60,
    askSeconds: 30,
    returnUrl: "https://payos.vn/",
  },
  times: {
    qrMinutes: 10,
    orderKeepMinutes: 30,
    ticketMinutes: 45,
    addonKeepMinutes: 30,
    redeemResendSeconds: 120,
    deviceOfflineSeconds: 15,
    deviceForgetMinutes: 10,
    pingSeconds: 15,
  },
  codeGuard: { maxWrong: 5, lockMinutes: 5 },
  defaultMaxPeople: 8,
  discrepancyThresholdVnd: 10_000,
  reportRecipients: ["Area Manager (sample)", "Shop Owner (sample)"],
  boothDevices: {},
  deviceNames: {},
  checklists: {
    opensAt: "09:00",
    closesAt: "21:00",
    closingMinutesBefore: 15,
    newDayAt: "04:00",
    timeoutSeconds: 3,
    outsideKeepSeconds: 30,
    boothExtraMinutes: 15,
    minFreeDiskGb: 20,
    diskPath: null,
    internetUrls: ["https://cp.cloudflare.com/generate_204", "https://www.gstatic.com/generate_204"],
  },
  services: { print: "http://127.0.0.1:7004", media: "http://127.0.0.1:7003" },
  backup: { dir: null, keepDays: 14, pgDump: "pg_dump" },
  catalog: { packagesFile: null, addonsFile: null },
};

type DeepPartial<T> = T extends unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
export type SettingsPatch = DeepPartial<Settings>;

const isGroup = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Maps whose keys are device ids, so any key is allowed. */
const OPEN_MAPS = new Set(["boothDevices", "deviceNames"]);

function merge(base: Record<string, unknown>, patch: Record<string, unknown>, where: string): Record<string, unknown> {
  const out = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const name = where ? `${where}.${key}` : key;
    // A typo in a settings file must stop the start, not be ignored quietly.
    if (!(key in base)) throw new Error(`settings: unknown key "${name}"`);
    const old = base[key];
    out[key] = isGroup(old) && isGroup(value) && !OPEN_MAPS.has(name) ? merge(old, value, name) : value;
  }
  return out;
}

export function makeSettings(patch: SettingsPatch = {}): Settings {
  const s = merge(
    defaultSettings as unknown as Record<string, unknown>,
    patch as Record<string, unknown>,
    "",
  ) as unknown as Settings;
  validate(s);
  return s;
}

export function loadSettings(file: string | undefined): Settings {
  if (!file) return makeSettings();
  return makeSettings(JSON.parse(readFileSync(file, "utf8")) as SettingsPatch);
}

function validate(s: Settings): void {
  const fail = (message: string): never => {
    throw new Error(`settings: ${message}`);
  };
  if (!/^[A-Za-z0-9_-]+$/.test(s.shop.code)) fail("shop.code must be letters and digits");
  if (!/^[A-Z][A-Z0-9]{0,5}$/.test(s.shop.orderCodePrefix)) fail("shop.orderCodePrefix must be 1 to 6 capitals or digits");
  const positive: [string, number][] = [
    ...Object.entries(s.times).map(([k, v]): [string, number] => [`times.${k}`, v]),
    ["codeGuard.maxWrong", s.codeGuard.maxWrong],
    ["codeGuard.lockMinutes", s.codeGuard.lockMinutes],
    ["defaultMaxPeople", s.defaultMaxPeople],
    ["discrepancyThresholdVnd", s.discrepancyThresholdVnd],
    ["backup.keepDays", s.backup.keepDays],
    ["bank.timeoutSeconds", s.bank.timeoutSeconds],
    ["bank.restSeconds", s.bank.restSeconds],
    ["bank.askSeconds", s.bank.askSeconds],
    ...(["closingMinutesBefore", "timeoutSeconds", "outsideKeepSeconds", "boothExtraMinutes", "minFreeDiskGb"] as const).map(
      (k): [string, number] => [`checklists.${k}`, s.checklists[k]],
    ),
  ];
  for (const [name, value] of positive) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) fail(`${name} must be a positive number`);
  }
  if (!Array.isArray(s.bank.order) || [...s.bank.order].sort().join() !== "payos,sepay") {
    fail('bank.order must name "payos" and "sepay" once each');
  }
  if (!URL.canParse(s.bank.returnUrl)) fail("bank.returnUrl must be a web address");
  if (!Array.isArray(s.reportRecipients) || s.reportRecipients.length === 0) fail("reportRecipients must not be empty");
  for (const key of ["opensAt", "closesAt", "newDayAt"] as const) {
    if (typeof s.checklists[key] !== "string" || clockMinutes(s.checklists[key]) === null) {
      fail(`checklists.${key} must be a time like "21:00"`);
    }
  }
  const { internetUrls } = s.checklists;
  if (!Array.isArray(internetUrls) || internetUrls.length === 0 || !internetUrls.every((u) => URL.canParse(u))) {
    fail("checklists.internetUrls must be a list of web addresses");
  }
  for (const [name, url] of Object.entries(s.services)) {
    if (url !== null && (typeof url !== "string" || !URL.canParse(url) || url.endsWith("/"))) {
      fail(`services.${name} must look like http://127.0.0.1:7004, or be null`);
    }
  }
  for (const [id, n] of Object.entries(s.boothDevices)) {
    if (!Number.isInteger(n) || n < 1) fail(`boothDevices["${id}"] must be a booth number from 1`);
  }
}

/** shared-contracts/data next to this service in the repo, or CONTRACTS_DATA_DIR in a container. */
export function contractsDataDir(): string {
  return (
    process.env.CONTRACTS_DATA_DIR ??
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../shared-contracts/data")
  );
}
