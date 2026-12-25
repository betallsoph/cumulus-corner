import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockPosApi } from "../../src/api/mock/pos-mock.ts";
import { MOCK_USED_CODE } from "../../src/api/mock/scenarios.ts";
import { ApiError, apiErrorFromResponse } from "../../src/api/errors.ts";
import type { CreateOrderRequest, Order, StreamHandlers } from "../../src/api/types.ts";
import { buildCreateOrderRequest, initialFlowState, step } from "../../src/flow/flow.ts";
import type { FlowEvent, FlowState } from "../../src/flow/flow.ts";
import { FlowController } from "../../src/flow/flowController.ts";

const NOW = 1_000_000;
const offer = { percentOff: 20, prices: { "nhom-ban": 79_000 } };

function run(state: FlowState, events: FlowEvent[]) {
  const effects = [];
  for (const event of events) {
    const next = step(state, event, NOW);
    state = next.state;
    effects.push(...next.effects);
  }
  return { state, effects };
}

const typed = (code: string): FlowEvent[] => [...code].map((d) => ({ type: "repeatDigit", d }));

describe("discount for another round", () => {
  it("checks the code at the sixth digit and sends it with the order", () => {
    const start = run(initialFlowState(NOW), [{ type: "start", lang: "vi" }, { type: "repeatOpen" }]);
    const { state, effects } = run(start.state, typed("246810"));
    expect(effects).toEqual([{ type: "checkRepeatCode", code: "246810" }]);
    expect(state.repeatEntry).toEqual({ digits: "246810", checking: true, error: null });

    const offered = run(state, [
      { type: "repeatOffered", code: "246810", offer },
      { type: "selectPackage", packageId: "nhom-ban" },
      { type: "selectPeople", n: 3 },
    ]).state;
    expect(offered.repeatEntry).toBeNull();
    expect(buildCreateOrderRequest(offered, "bank")?.repeatCode).toBe("246810");

    const changed = run(offered, [{ type: "changePackage" }]).state;
    expect(changed.repeatOffer?.code).toBe("246810");
    const left = run(changed, [{ type: "back" }]).state;
    expect(left.repeatOffer).toBeNull();
    expect(buildCreateOrderRequest({ ...left, selectedPackageId: "x", people: 1 }, "bank")).not.toHaveProperty(
      "repeatCode",
    );
  });

  it("shows why a code was refused and starts over at the next digit", () => {
    const start = run(initialFlowState(NOW), [
      { type: "start", lang: "vi" },
      { type: "repeatOpen" },
      ...typed("111111"),
      { type: "repeatRefused", code: "111111", error: "refused" },
    ]);
    expect(start.state.repeatEntry?.error).toBe("refused");
    expect(run(start.state, typed("2")).state.repeatEntry).toEqual({ digits: "2", checking: false, error: null });
  });

  it("drops an answer that comes after the customer went back", () => {
    const { state } = run(initialFlowState(NOW), [
      { type: "start", lang: "vi" },
      { type: "repeatOpen" },
      ...typed("246810"),
      { type: "repeatClose" },
      { type: "repeatOffered", code: "246810", offer },
    ]);
    expect(state.repeatOffer).toBeNull();
  });

  it("goes back to the full prices when the order is refused", () => {
    const { state } = run(
      {
        ...initialFlowState(NOW),
        screen: "payment",
        paymentPhase: "creating",
        repeatOffer: { ...offer, code: "246810" },
      },
      [{ type: "repeatRefused", code: "246810", error: "refused" }],
    );
    expect(state.screen).toBe("package");
    expect(state.repeatOffer).toBeNull();
    expect(state.repeatEntry?.error).toBe("refused");
  });

  it("tells a refused code from an unknown order", async () => {
    const answer = (status: number, code: string) =>
      apiErrorFromResponse(new Response(JSON.stringify({ error: { code, message: "" } }), { status }));
    expect((await answer(404, "repeat_code_not_usable")).kind).toBe("repeatCodeNotUsable");
    expect((await answer(404, "not_found")).kind).toBe("notFound");
    expect((await answer(429, "too_many_attempts")).kind).toBe("tooManyAttempts");
  });
});

describe("mock discount", () => {
  const request: CreateOrderRequest = {
    packageId: "nhom-ban",
    people: 3,
    zaloPhone: null,
    zaloConsent: false,
    lang: "vi",
    method: "cash",
    repeatCode: MOCK_USED_CODE,
  };

  it("gives the discount to one order at a time, until one is paid", async () => {
    const api = createMockPosApi({ scenario: "cash", now: () => NOW, attachWindowMock: false });
    expect((await api.repeatOffer(MOCK_USED_CODE)).prices["nhom-ban"]).toBe(79_000);
    const first = await api.createOrder(request);
    const second = await api.createOrder(request);
    expect(second).toMatchObject({ amountVnd: 79_000, discountVnd: 20_000 });
    expect((await api.getOrder(first.id)).status).toBe("cancelled");
  });

  it("locks after five wrong codes", async () => {
    const api = createMockPosApi({ scenario: "demo", now: () => NOW, attachWindowMock: false });
    const kinds = [];
    for (let i = 0; i < 5; i += 1) {
      kinds.push(await api.repeatOffer("111111").catch((e: ApiError) => e.kind));
    }
    expect(kinds).toEqual([...Array(4).fill("repeatCodeNotUsable"), "tooManyAttempts"]);
    await expect(api.repeatOffer(MOCK_USED_CODE)).rejects.toMatchObject({ kind: "tooManyAttempts" });
  });
});

describe("live channel", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ignores an order that is not on the screen", () => {
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
    const api = createMockPosApi({ scenario: "demo", now: () => NOW, attachWindowMock: false });
    let handlers: StreamHandlers | undefined;
    const controller = new FlowController({
      ...api,
      subscribe(h) {
        handlers = h;
        return () => {};
      },
    });
    controller.dispatch({ type: "start", lang: "vi" });
    handlers?.onOrder({ id: "earlier", status: "cancelled", ticket: null } as Order);
    expect(controller.state.screen).toBe("package");
    controller.destroy();
  });
});
