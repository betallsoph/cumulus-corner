import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as storageApi from "../../src/storage";
import {
  clearCurrentOrderId,
  readCurrentOrderId,
  readDeviceKey,
  storageKeys,
  writeCurrentOrderId,
} from "../../src/storage";

function memoryLocalStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("storage", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryLocalStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("read write clear order id", () => {
    expect(readCurrentOrderId()).toBeNull();
    writeCurrentOrderId("ord-abc");
    expect(readCurrentOrderId()).toBe("ord-abc");
    clearCurrentOrderId();
    expect(readCurrentOrderId()).toBeNull();
  });

  it("read device key", () => {
    localStorage.setItem(storageKeys.deviceKey, "dev-key-1");
    expect(readDeviceKey()).toBe("dev-key-1");
  });

  it("without localStorage behaves empty, no throw", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(readCurrentOrderId()).toBeNull();
    expect(readDeviceKey()).toBeNull();
    expect(() => {
      writeCurrentOrderId("ord-x");
      clearCurrentOrderId();
    }).not.toThrow();
  });

  it("no API stores PIN", () => {
    const names = Object.keys(storageApi);
    expect(names.some((n) => /pin/i.test(n))).toBe(false);
  });
});