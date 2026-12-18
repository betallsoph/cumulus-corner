import { describe, expect, it } from "vitest";
import { copy } from "../../src/copy.ts";

describe("copy", () => {
  it("has no empty strings and no emoji", () => {
    const emoji = /\p{Extended_Pictographic}/u;
    const walk = (val: unknown, path: string) => {
      if (typeof val === "string") {
        expect(val.length, path).toBeGreaterThan(0);
        expect(val, path).not.toMatch(emoji);
      } else if (typeof val === "function") {
        void val;
      } else if (val && typeof val === "object") {
        for (const [k, v] of Object.entries(val)) walk(v, `${path}.${k}`);
      }
    };
    walk(copy, "copy");
  });
});