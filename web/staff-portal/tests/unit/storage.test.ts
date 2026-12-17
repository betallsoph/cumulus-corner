import { describe, expect, it } from "vitest";
import { readDeviceKey } from "../../src/storage.ts";

describe("storage", () => {
  it("returns null when empty", () => {
    expect(readDeviceKey()).toBeNull();
  });
});