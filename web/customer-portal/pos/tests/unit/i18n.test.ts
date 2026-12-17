import { describe, expect, it } from "vitest";
import { dict, t, type Key } from "../../src/i18n";

const EMOJI = /\p{Extended_Pictographic}/u;
const PLACEHOLDER = /\{(\w+)\}/g;

function placeholders(s: string): string[] {
  return [...s.matchAll(PLACEHOLDER)].map((m) => m[1]);
}

describe("i18n", () => {
  it("vi and en share the same keys", () => {
    const viKeys = Object.keys(dict.vi).sort();
    const enKeys = Object.keys(dict.en).sort();
    expect(enKeys).toEqual(viKeys);
  });

  it("no empty strings or emoji", () => {
    for (const lang of ["vi", "en"] as const) {
      for (const key of Object.keys(dict[lang]) as Key[]) {
        const value = dict[lang][key];
        expect(value.length, `${lang}.${key}`).toBeGreaterThan(0);
        expect(value, `${lang}.${key}`).not.toMatch(EMOJI);
      }
    }
  });

  it("every {placeholder} in vi appears in en for the same key", () => {
    for (const key of Object.keys(dict.vi) as Key[]) {
      const viPh = placeholders(dict.vi[key]).sort();
      const enPh = placeholders(dict.en[key]).sort();
      expect(enPh, key).toEqual(viPh);
    }
  });

  it("t() substitutes variables", () => {
    expect(t("vi", "idle.queue", { n: 2, m: 15 })).toBe(
      "Đang chờ: 2 nhóm, khoảng 15 phút",
    );
    expect(t("en", "money", { n: "99,000" })).toBe("99,000 VND");
  });
});