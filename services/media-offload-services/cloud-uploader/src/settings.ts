import { readFileSync } from "node:fs";

/** Everything the shop may want to change without touching code. Secrets stay in environment variables. */
export interface Settings {
  shop: { code: string };
  /** Device id from the gateway to booth number. */
  boothDevices: Record<string, number>;
  watermark: {
    /** Written over the preview a customer sees until they buy, and on the card shown for a file that cannot be read. */
    text: string;
  };
  upload: {
    /** The next file waits until no booth has sent anything for this long. */
    quietSeconds: number;
    /** But never longer than this, so a busy evening does not keep customers waiting. */
    maxWaitSeconds: number;
    /** Without internet the tries come further and further apart, from the first number to the second. */
    retryFirstSeconds: number;
    retryMaxSeconds: number;
    /** A visit the cloud refused is tried again this much later. */
    refusedMinutes: number;
    /** An upload that moves no byte for this long is given up. */
    stallSeconds: number;
  };
  keep: {
    /** Days the files stay on the shop's disk after they reached the cloud. */
    localDays: number;
    /** Days a visit is kept whose booth never said it was complete. */
    unfinishedDays: number;
  };
  /** The program that takes a still picture out of a video. Null shows a plain card instead. */
  ffmpeg: string | null;
}

export const defaultSettings: Settings = {
  shop: { code: "DL01" },
  boothDevices: {},
  watermark: { text: "Cumulus Corner" },
  upload: {
    quietSeconds: 5,
    maxWaitSeconds: 60,
    retryFirstSeconds: 2,
    retryMaxSeconds: 60,
    refusedMinutes: 60,
    stallSeconds: 30,
  },
  keep: { localDays: 14, unfinishedDays: 14 },
  ffmpeg: "ffmpeg",
};

type DeepPartial<T> = T extends unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
export type SettingsPatch = DeepPartial<Settings>;

const isGroup = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function merge(base: Record<string, unknown>, patch: Record<string, unknown>, where: string): Record<string, unknown> {
  const out = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const name = where ? `${where}.${key}` : key;
    // A typo in a settings file must stop the start, not be ignored quietly.
    if (!(key in base)) throw new Error(`settings: unknown key "${name}"`);
    const old = base[key];
    // Keys of boothDevices are device ids, so any key is allowed there.
    out[key] = isGroup(old) && isGroup(value) && name !== "boothDevices" ? merge(old, value, name) : value;
  }
  return out;
}

export function makeSettings(patch: SettingsPatch = {}): Settings {
  const s = merge(defaultSettings as unknown as Record<string, unknown>, patch as Record<string, unknown>, "") as unknown as Settings;
  const fail = (message: string): never => {
    throw new Error(`settings: ${message}`);
  };
  if (!/^[A-Za-z0-9_-]+$/.test(s.shop.code)) fail("shop.code must be letters and digits");
  for (const [group, values] of Object.entries({ upload: s.upload, keep: s.keep })) {
    for (const [name, value] of Object.entries(values)) {
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) fail(`${group}.${name} must be a positive number`);
    }
  }
  for (const [id, n] of Object.entries(s.boothDevices)) {
    if (!Number.isInteger(n) || n < 1 || n > 1000) fail(`boothDevices["${id}"] must be a booth number from 1`);
  }
  if (typeof s.watermark.text !== "string" || !s.watermark.text.trim()) fail("watermark.text must not be empty");
  if (s.ffmpeg !== null && typeof s.ffmpeg !== "string") fail("ffmpeg must be the name of the program, or null");
  return s;
}

export function loadSettings(file: string | undefined): Settings {
  return makeSettings(file ? (JSON.parse(readFileSync(file, "utf8")) as SettingsPatch) : {});
}
