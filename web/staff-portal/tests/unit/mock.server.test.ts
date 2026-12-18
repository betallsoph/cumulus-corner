import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockStaffApi } from "../../src/api/mock/staff-mock.ts";
import { ALL_SCENARIOS, type ScenarioName } from "../../src/api/mock/scenarios.ts";

describe("mock server", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("hub-down blocks until window passes", async () => {
    let ms = 0;
    const api = createMockStaffApi({
      scenario: "hub-down",
      now: () => ms,
      attachWindowMock: false,
    });
    await api.getStatus();
    ms = 6_000;
    await expect(api.getStatus()).rejects.toMatchObject({ kind: "network" });
    ms = 36_000;
    const st = await api.getStatus();
    expect(st.shop.code).toBe("DL01");
    const orders = await api.listOrders();
    expect(orders.some((o) => o.needsAction)).toBe(true);
  });

  it("hub-down subscribe receives no stream events during outage", async () => {
    vi.useFakeTimers();
    let ms = 0;
    const tick = async (by: number) => {
      ms += by;
      await vi.advanceTimersByTimeAsync(by);
    };
    const api = createMockStaffApi({
      scenario: "hub-down",
      now: () => ms,
      attachWindowMock: false,
    });
    await tick(6_000);
    let status = 0;
    let device = 0;
    let order = 0;
    const stop = api.subscribe({
      onStatus: () => {
        status += 1;
      },
      onDevice: () => {
        device += 1;
      },
      onOrder: () => {
        order += 1;
      },
      onDisconnect: () => {},
    });
    await tick(20_000);
    expect(status).toBe(0);
    expect(device).toBe(0);
    expect(order).toBe(0);
    stop();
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

  const expectations: Record<
    ScenarioName,
    (api: ReturnType<typeof createMockStaffApi>) => Promise<void>
  > = {
    demo: async (api) => {
      const st = await api.getStatus();
      expect(st.queue?.groupsWaiting).toBe(2);
      const orders = await api.listOrders();
      expect(orders.length).toBeGreaterThanOrEqual(15);
      expect(orders.some((o) => o.needsAction)).toBe(true);
      expect(orders.filter((o) => o.status === "paid").every((o) => o.payments.length > 0)).toBe(
        true,
      );
      const devices = await api.listDevices();
      expect(devices.length).toBe(1);
    },
    quiet: async (api) => {
      const st = await api.getStatus();
      expect(st.queue?.groupsWaiting).toBe(0);
      const orders = await api.listOrders();
      expect(orders).toHaveLength(0);
    },
    rush: async (api) => {
      const orders = await api.listOrders();
      const needs = orders.filter((o) => o.needsAction);
      expect(needs.length).toBeGreaterThanOrEqual(6);
      expect(orders.some((o) => o.status === "duplicate")).toBe(true);
      expect(orders.some((o) => o.status === "wrong_amount")).toBe(true);
    },
    "ipad-offline": async (api) => {
      const devices = await api.listDevices();
      expect(devices[0]?.screen).toBe("payment");
      expect(devices[0]?.orderCode).toMatch(/^D\d+/);
    },
    "two-ipads": async (api) => {
      const devices = await api.listDevices();
      expect(devices).toHaveLength(2);
    },
    "bank-off": async (api) => {
      const st = await api.getStatus();
      expect(st.paymentOnline).toBe(false);
    },
    "stream-down": async (api) => {
      let disconnected = false;
      const stop = api.subscribe({
        onDisconnect: () => {
          disconnected = true;
        },
      });
      expect(disconnected).toBe(true);
      stop();
      await api.getStatus();
    },
    "hub-down": async (api) => {
      await api.getStatus();
    },
    conflict: async (api) => {
      const cash = (await api.listOrders()).find((o) => o.code === "D900");
      expect(cash?.status).toBe("awaiting_cash");
    },
    "zalo-fail": async (api) => {
      const d417 = (await api.listOrders()).find((o) => o.code === "D417");
      expect(d417?.zalo).toBe("failed");
    },
    unauthorized: async (api) => {
      await expect(api.getStatus()).rejects.toMatchObject({ kind: "unauthorized" });
    },
  };

  for (const name of ALL_SCENARIOS) {
    it(`scenario ${name} matches expected situation`, async () => {
      const api = createMockStaffApi({ scenario: name, attachWindowMock: false });
      await expectations[name](api);
    });
  }
});