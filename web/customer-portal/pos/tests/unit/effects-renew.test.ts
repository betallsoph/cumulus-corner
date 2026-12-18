import { describe, expect, it, vi } from "vitest";
import { createMockPosApi } from "../../src/api/mock/pos-mock.ts";
import { runFlowEffects } from "../../src/flow/effects.ts";
import {
  initialFlowState,
  type FlowEvent,
  type FlowState,
} from "../../src/flow/flow.ts";

describe("renewOrder effect", () => {
  it("renews QR when bank code expires (expire scenario)", async () => {
    let t = 1_000_000;
    const api = createMockPosApi({
      scenario: "expire",
      now: () => t,
      attachWindowMock: false,
    });
    const catalog = await api.getCatalog();
    const created = await api.createOrder({
      packageId: catalog.packages[0].id,
      people: 2,
      method: "bank",
      lang: "vi",
      zaloPhone: null,
      zaloConsent: false,
    });
    t += 25_000;

    const state: FlowState = {
      ...initialFlowState(t),
      screen: "payment",
      paymentPhase: "4b",
      order: created,
      catalog,
    };

    const events: FlowEvent[] = [];
    const dispatch = vi.fn((e: FlowEvent) => {
      events.push(e);
    });

    await runFlowEffects(api, () => state, [{ type: "renewOrder" }], dispatch);

    const updated = events.find((e) => e.type === "orderUpdated");
    expect(updated).toBeDefined();
    if (!updated || updated.type !== "orderUpdated") return;
    expect(new Date(updated.order.bank!.expiresAt).getTime()).toBeGreaterThan(t);
    expect(events.some((e) => e.type === "apiSuccess")).toBe(true);
  });

});