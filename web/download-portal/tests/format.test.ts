import { describe, expect, it } from "vitest";
import { formatDownloadDate, formatVnd } from "../src/lib/format.ts";

describe("formatDownloadDate", () => {
  it("formats ISO timestamps in Asia/Ho_Chi_Minh as dd/mm/yyyy", () => {
    expect(formatDownloadDate("2024-06-01T17:30:00+07:00")).toBe("01/06/2024");
    expect(formatDownloadDate("2024-12-31T23:59:00+00:00")).toBe("01/01/2025");
  });
});

describe("formatVnd", () => {
  it("uses dot grouping and a d suffix", () => {
    expect(formatVnd(10_000)).toBe("10.000d");
    expect(formatVnd(990_000)).toBe("990.000d");
    expect(formatVnd(0)).toBe("0d");
  });

  it("keeps a minus sign for negative amounts", () => {
    expect(formatVnd(-10_000)).toBe("-10.000d");
  });
});