import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  consumeDeviceKeyFromLocation,
  readDeviceKey,
  storageKeys,
} from "../../src/storage.ts";

const VALID_KEY = `ccd_${"B".repeat(43)}`;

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

  it("returns null when empty", () => {
    expect(readDeviceKey()).toBeNull();
  });

  it("consumeDeviceKeyFromLocation saves valid key and strips query", () => {
    const replaceState = vi.fn();
    vi.stubGlobal("history", { replaceState });
    consumeDeviceKeyFromLocation({
      href: `http://shop.example/staff/?key=${VALID_KEY}`,
      pathname: "/staff/",
      search: `?key=${VALID_KEY}`,
      hash: "",
    } as Location);
    expect(readDeviceKey()).toBe(VALID_KEY);
    expect(localStorage.getItem(storageKeys.deviceKey)).toBe(VALID_KEY);
    expect(replaceState).toHaveBeenCalledWith(null, "", "/staff/");
  });

  it("consumeDeviceKeyFromLocation drops invalid key from URL only", () => {
    const replaceState = vi.fn();
    vi.stubGlobal("history", { replaceState });
    consumeDeviceKeyFromLocation({
      href: "http://shop.example/staff/?key=short",
      pathname: "/staff/",
      search: "?key=short",
      hash: "",
    } as Location);
    expect(readDeviceKey()).toBeNull();
    expect(replaceState).toHaveBeenCalledWith(null, "", "/staff/");
  });
});