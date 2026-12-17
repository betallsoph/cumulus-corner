const KEY_DEVICE = "staff.deviceKey";

function storage(): Storage | null {
  try {
    const ls = globalThis.localStorage;
    if (typeof ls === "undefined" || ls === null) return null;
    const probe = "__staff_storage_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

export function readDeviceKey(): string | null {
  const s = storage();
  if (!s) return null;
  try {
    return s.getItem(KEY_DEVICE);
  } catch {
    return null;
  }
}

export const storageKeys = {
  deviceKey: KEY_DEVICE,
} as const;