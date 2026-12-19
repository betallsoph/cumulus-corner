import { describe, expect, it } from "vitest";
import { formatDownloadDate, formatVnd } from "../src/lib/format.ts";

describe("formatDownloadDate", () => {
  it("formats ISO timestamps in Asia/Ho_Chi_Minh as dd/mm/yyyy", () => {
    expect(formatDownloadDate("2024-06-01T17:30:00+07:00")).toBe("01/06/2024");
    expect(formatDownloadDate("2024-12-31T23:59:00+00:00")).toBe("01/01/2025");
  });
});

describe("formatVnd", () => {
  it("uses dot grouping and đ suffix in Vietnamese", () => {
    expect(formatVnd(10_000, "vi")).toBe("10.000đ");
    expect(formatVnd(990_000, "vi")).toBe("990.000đ");
    expect(formatVnd(0, "vi")).toBe("0đ");
  });

  it("uses en-US grouping and VND in English", () => {
    expect(formatVnd(10_000, "en")).toBe("10,000 VND");
    expect(formatVnd(990_000, "en")).toBe("990,000 VND");
    expect(formatVnd(0, "en")).toBe("0 VND");
  });

  it("keeps a minus sign for negative amounts", () => {
    expect(formatVnd(-10_000, "vi")).toBe("-10.000đ");
    expect(formatVnd(-10_000, "en")).toBe("-10,000 VND");
  });
});