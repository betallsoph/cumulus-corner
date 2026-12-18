import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as storageApi from "../../src/storage";
import {
  clearCurrentOrderId,
  consumeDeviceKeyFromLocation,
  readCurrentOrderId,
  readDeviceKey,
  storageKeys,
  writeCurrentOrderId,
} from "../../src/storage";

const VALID_KEY = `ccd_${"A".repeat(43)}`;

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

  it("consumeDeviceKeyFromLocation saves valid key and strips query", () => {
    const replaceState = vi.fn();
    vi.stubGlobal("history", { replaceState });
    consumeDeviceKeyFromLocation({
      href: `http://shop.example/pos/?key=${VALID_KEY}&x=1`,
      pathname: "/pos/",
      search: `?key=${VALID_KEY}&x=1`,
      hash: "",
    } as Location);
    expect(readDeviceKey()).toBe(VALID_KEY);
    expect(replaceState).toHaveBeenCalledWith(null, "", "/pos/?x=1");
  });

  it("consumeDeviceKeyFromLocation ignores invalid key but still strips", () => {
    const replaceState = vi.fn();
    vi.stubGlobal("history", { replaceState });
    consumeDeviceKeyFromLocation({
      href: "http://shop.example/pos/?key=bad",
      pathname: "/pos/",
      search: "?key=bad",
      hash: "",
    } as Location);
    expect(readDeviceKey()).toBeNull();
    expect(replaceState).toHaveBeenCalledWith(null, "", "/pos/");
  });
});