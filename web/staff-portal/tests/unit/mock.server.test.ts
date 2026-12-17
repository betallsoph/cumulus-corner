import { describe, expect, it } from "vitest";
import { createMockStaffApi } from "../../src/api/mock/server.ts";
import { ALL_SCENARIOS } from "../../src/api/mock/scenarios.ts";

describe("mock server", () => {
  it("hub-down blocks until window passes", async () => {
    let ms = 0;
    const api = createMockStaffApi({
      scenario: "hub-down",
      now: () => ms,
      attachWindowMock: false,
    });
    await expect(api.getStatus()).rejects.toMatchObject({ kind: "network" });
    ms = 31_000;
    const st = await api.getStatus();
    expect(st.shop.code).toBe("DL01");
    const orders = await api.listOrders();
    expect(orders.some((o) => o.needsAction)).toBe(true);
  });

  it("reject empty note on resolve", async () => {
    const api = createMockStaffApi({ scenario: "rush", attachWindowMock: false });
    const dup = (await api.listOrders()).find((o) => o.status === "duplicate" && o.needsAction);
    expect(dup).toBeTruthy();
    await expect(api.resolve(dup!.id, { note: "  " })).rejects.toMatchObject({ kind: "invalid" });
  });

  it("second resolve returns conflict", async () => {
    const api = createMockStaffApi({ scenario: "rush", attachWindowMock: false });
    const dup = (await api.listOrders()).find((o) => o.status === "duplicate" && o.needsAction);
    await api.resolve(dup!.id, { note: "done" });
    await expect(api.resolve(dup!.id, { note: "again" })).rejects.toMatchObject({ kind: "conflict" });
  });

  for (const name of ALL_SCENARIOS) {
    it(`scenario ${name} seeds without throw`, async () => {
      const api = createMockStaffApi({ scenario: name, attachWindowMock: false });
      if (name === "unauthorized") {
        await expect(api.getStatus()).rejects.toMatchObject({ kind: "unauthorized" });
        return;
      }
      if (name === "hub-down") {
        await expect(api.getStatus()).rejects.toMatchObject({ kind: "network" });
        return;
      }
      await api.getStatus();
      await api.listOrders();
    });
  }
});