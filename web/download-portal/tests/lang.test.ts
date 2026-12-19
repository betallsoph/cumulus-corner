import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DOWNLOAD_LANG_STORAGE_KEY,
  detectPhoneLang,
  readStoredLang,
  resolveDownloadLang,
  toggleDownloadLang,
} from "../src/lib/lang.ts";

function memoryLocalStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("detectPhoneLang", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("prefers Vietnamese when the phone lists vi", () => {
    vi.stubGlobal("navigator", { language: "en-US", languages: ["vi-VN", "en-US"] });
    expect(detectPhoneLang()).toBe("vi");
  });

  it("defaults to English otherwise", () => {
    vi.stubGlobal("navigator", { language: "en-US", languages: ["en-US"] });
    expect(detectPhoneLang()).toBe("en");
  });
});

describe("resolveDownloadLang", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryLocalStorage());
    vi.stubGlobal("navigator", { language: "en-US", languages: ["en-US"] });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses session lang when nothing is stored", () => {
    expect(resolveDownloadLang("vi")).toBe("vi");
    expect(resolveDownloadLang("en")).toBe("en");
  });

  it("falls back to phone language when session lang is null", () => {
    expect(resolveDownloadLang(null)).toBe("en");
  });

  it("prefers localStorage over session and phone", () => {
    localStorage.setItem(DOWNLOAD_LANG_STORAGE_KEY, "en");
    expect(resolveDownloadLang("vi")).toBe("en");
    expect(readStoredLang()).toBe("en");
  });
});

describe("toggleDownloadLang", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryLocalStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("flips language and persists the choice", () => {
    expect(toggleDownloadLang("vi")).toBe("en");
    expect(localStorage.getItem(DOWNLOAD_LANG_STORAGE_KEY)).toBe("en");
    expect(toggleDownloadLang("en")).toBe("vi");
    expect(localStorage.getItem(DOWNLOAD_LANG_STORAGE_KEY)).toBe("vi");
  });
});