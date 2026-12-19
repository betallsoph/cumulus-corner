import type { DownloadLang } from "./types.ts";

export type UiLang = "vi" | "en";

export const DOWNLOAD_LANG_STORAGE_KEY = "cc-download-lang";

export function detectPhoneLang(): UiLang {
  const langs =
    typeof navigator !== "undefined" && navigator.languages?.length
      ? navigator.languages
      : typeof navigator !== "undefined"
        ? [navigator.language]
        : ["en"];
  return langs.some((l) => l?.toLowerCase().startsWith("vi")) ? "vi" : "en";
}

export function readStoredLang(): UiLang | null {
  try {
    const saved = localStorage.getItem(DOWNLOAD_LANG_STORAGE_KEY);
    if (saved === "vi" || saved === "en") return saved;
  } catch {
    // private mode or blocked storage
  }
  return null;
}

/** Prefer saved toggle, then session language, then the phone default. */
export function resolveDownloadLang(sessionLang: DownloadLang): UiLang {
  const stored = readStoredLang();
  if (stored) return stored;
  if (sessionLang === "vi" || sessionLang === "en") return sessionLang;
  return detectPhoneLang();
}

export function toggleDownloadLang(current: UiLang): UiLang {
  const next: UiLang = current === "vi" ? "en" : "vi";
  try {
    localStorage.setItem(DOWNLOAD_LANG_STORAGE_KEY, next);
  } catch {
    // still return the toggled value for the current visit
  }
  return next;
}