// Bộ nhớ trình duyệt: chỉ mã đơn và khóa thiết bị; không lưu PIN.

const KEY_ORDER = "pos.currentOrderId";
const KEY_DEVICE = "pos.deviceKey";

function storage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const probe = "__pos_storage_probe__";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return localStorage;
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
    // trang vẫn chạy
  }
}

export function clearCurrentOrderId(): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(KEY_ORDER);
  } catch {
    // trang vẫn chạy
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

/** Khóa lưu trữ, dùng kiểm thử */
export const storageKeys = {
  currentOrderId: KEY_ORDER,
  deviceKey: KEY_DEVICE,
} as const;