import { describe, expect, it } from "vitest";
import { dict, t, type Key } from "../../src/i18n";

const EMOJI = /\p{Extended_Pictographic}/u;
const PLACEHOLDER = /\{(\w+)\}/g;

function placeholders(s: string): string[] {
  return [...s.matchAll(PLACEHOLDER)].map((m) => m[1]);
}

describe("i18n", () => {
  it("hai bộ cùng tập khóa", () => {
    const viKeys = Object.keys(dict.vi).sort();
    const enKeys = Object.keys(dict.en).sort();
    expect(enKeys).toEqual(viKeys);
  });

  it("không câu rỗng, không emoji", () => {
    for (const lang of ["vi", "en"] as const) {
      for (const key of Object.keys(dict[lang]) as Key[]) {
        const value = dict[lang][key];
        expect(value.length, `${lang}.${key}`).toBeGreaterThan(0);
        expect(value, `${lang}.${key}`).not.toMatch(EMOJI);
      }
    }
  });

  it("mỗi chỗ trống ở vi cũng có ở en của cùng khóa", () => {
    for (const key of Object.keys(dict.vi) as Key[]) {
      const viPh = placeholders(dict.vi[key]).sort();
      const enPh = placeholders(dict.en[key]).sort();
      expect(enPh, key).toEqual(viPh);
    }
  });

  it("t() điền biến", () => {
    expect(t("vi", "idle.queue", { n: 2, m: 15 })).toBe(
      "Đang chờ: 2 nhóm, khoảng 15 phút",
    );
    expect(t("en", "money", { n: "99,000" })).toBe("99,000 VND");
  });
});