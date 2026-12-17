// Browser storage: order id and device key only; never stores PIN.

const KEY_ORDER = "pos.currentOrderId";
const KEY_DEVICE = "pos.deviceKey";

function storage(): Storage | null {
  try {
    const ls = globalThis.localStorage;
    if (typeof ls === "undefined" || ls === null) return null;
    const probe = "__pos_storage_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

export function readCurrentOrderId(): string | null {
  const s = storage();
  if (!s) return null;
  try {
    return s.getItem(KEY_ORDER);
  } catch {
    return null;
  }
}

export function writeCurrentOrderId(orderId: string): void {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(KEY_ORDER, orderId);
  } catch {
    // page still runs
  }
}

export function clearCurrentOrderId(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(KEY_ORDER);
  } catch {
    // page still runs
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

/** Storage keys, for tests */
export const storageKeys = {
  currentOrderId: KEY_ORDER,
  deviceKey: KEY_DEVICE,
} as const;