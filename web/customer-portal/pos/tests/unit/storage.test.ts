import { afterEach, describe, expect, it } from "vitest";
import * as storageApi from "../../src/storage";
import {
  clearCurrentOrderId,
  readCurrentOrderId,
  readDeviceKey,
  storageKeys,
  writeCurrentOrderId,
} from "../../src/storage";

describe("storage", () => {
  afterEach(() => {
    localStorage.removeItem(storageKeys.currentOrderId);
    localStorage.removeItem(storageKeys.deviceKey);
  });

  it("đọc ghi xóa mã đơn", () => {
    expect(readCurrentOrderId()).toBeNull();
    writeCurrentOrderId("ord-abc");
    expect(readCurrentOrderId()).toBe("ord-abc");
    clearCurrentOrderId();
    expect(readCurrentOrderId()).toBeNull();
  });

  it("đọc khóa thiết bị", () => {
    localStorage.setItem(storageKeys.deviceKey, "dev-key-1");
    expect(readDeviceKey()).toBe("dev-key-1");
  });

  it("không có API lưu PIN", () => {
    const names = Object.keys(storageApi);
    expect(names.some((n) => /pin/i.test(n))).toBe(false);
  });
});