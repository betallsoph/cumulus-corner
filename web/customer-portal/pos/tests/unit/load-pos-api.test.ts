import { describe, expect, it, vi, beforeEach } from "vitest";

describe("loadPosApi", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("parallel calls create only one mock server", async () => {
    const mod = await import("../../src/api/index.ts");
    const [a, b] = await Promise.all([mod.loadPosApi(), mod.loadPosApi()]);
    expect(a).toBe(b);
    expect(a.mock).toBe(true);
    if (typeof window !== "undefined") {
      expect(window.__posMock).toBeDefined();
      await a.heartbeat({
        screen: "idle",
        lang: "vi",
        orderId: null,
        build: "test",
        at: new Date().toISOString(),
      });
      expect(window.__posMock?.heartbeats().length).toBeGreaterThan(0);
    }
  });
});