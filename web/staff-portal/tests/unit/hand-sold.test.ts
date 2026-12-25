import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockStaffApi } from "../../src/api/mock/staff-mock.ts";
import { MOCK_USED_CODE, mockTransferPaidMs } from "../../src/api/mock/hand-sold.ts";
import { ApiError } from "../../src/api/errors.ts";
import { copy } from "../../src/copy.ts";
import { errorText } from "../../src/errorText.ts";
import { validActions } from "../../src/orders.ts";

type Panel = { payTransfer(short?: string): void; setBankOnline(): void };

function quietBoard() {
  const win: { __staffMock?: Panel } = {};
  vi.stubGlobal("window", win);
  const api = createMockStaffApi({ scenario: "quiet" });
  vi.unstubAllGlobals();
  return { api, panel: win.__staffMock! };
}
const ask = { packageId: "hoc-sinh", people: 2, note: null };

describe("tickets sold by hand, paid by transfer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits with a QR code, without a shift, and gets its ticket when the money is in", async () => {
    const { api } = quietBoard();
    await expect(api.createManualTicket(ask)).rejects.toMatchObject({ kind: "conflict" });

    const { order, handover } = await api.createManualTicket({ ...ask, method: "bank" });
    expect(handover).toBeNull();
    expect(order).toMatchObject({ source: "manual", status: "awaiting_payment", ticket: null });
    expect(order.bank?.transferNote).toBe(`${order.code} Cumulus`);
    expect(validActions(order)).toEqual(["showQr", "cancel"]);
    await expect(api.revealPin(order.id)).rejects.toMatchObject({ kind: "conflict" });

    await vi.advanceTimersByTimeAsync(mockTransferPaidMs);
    const paid = await api.getOrder(order.id);
    expect(paid).toMatchObject({ status: "paid", bank: null, needsAction: false });
    expect((await api.revealPin(order.id)).pin).toMatch(/^\d{6}$/);
    expect((await api.getShift()).entries).toEqual([]);
  });

  it("wrong amount, late, cancelled and paid twice end where the server puts them", async () => {
    const { api, panel } = quietBoard();
    const sell = async () => (await api.createManualTicket({ ...ask, method: "bank" })).order;

    const short = await sell();
    panel.payTransfer("short");
    expect(await api.getOrder(short.id)).toMatchObject({
      status: "wrong_amount",
      needsAction: true,
      bank: null,
    });

    const gone = await sell();
    await api.cancel(gone.id, { note: "khách đổi ý" });
    await vi.advanceTimersByTimeAsync(mockTransferPaidMs);
    expect(await api.getOrder(gone.id)).toMatchObject({ status: "cancelled", bank: null });

    panel.setBankOnline();
    await expect(sell()).rejects.toMatchObject({ code: "payment_offline" });
    panel.setBankOnline();
    const left = await sell();
    panel.setBankOnline();
    await vi.advanceTimersByTimeAsync(30 * 60_000);
    expect(await api.getOrder(left.id)).toMatchObject({ status: "expired", bank: null });
  });

  it("an old ticket code lowers the price once, for cash and by transfer", async () => {
    const { api } = quietBoard();
    await api.openShift({ staffName: "Lan", openingAmountVnd: 0 });
    const offer = await api.repeatOffer(MOCK_USED_CODE);
    expect(offer).toMatchObject({ percentOff: 20, prices: { "hoc-sinh": 31_000 } });

    const first = await api.createManualTicket({
      ...ask,
      method: "bank",
      repeatCode: MOCK_USED_CODE,
    });
    const second = await api.createManualTicket({ ...ask, repeatCode: MOCK_USED_CODE });
    expect(second.order).toMatchObject({ amountVnd: 31_000, discountVnd: 8_000 });
    expect((await api.getOrder(first.order.id)).status).toBe("cancelled");
    expect((await api.getShift()).cashCollectedVnd).toBe(31_000);
    await expect(api.repeatOffer(MOCK_USED_CODE)).rejects.toMatchObject({
      code: "repeat_code_not_usable",
    });
  });

  it("five wrong codes in a row lock the discount box", async () => {
    const { api } = quietBoard();
    for (let i = 0; i < 4; i++) {
      await expect(api.repeatOffer("000000")).rejects.toMatchObject({
        code: "repeat_code_not_usable",
      });
    }
    await expect(api.repeatOffer("000000")).rejects.toMatchObject({ code: "too_many_attempts" });
    await expect(api.repeatOffer(MOCK_USED_CODE)).rejects.toMatchObject({
      code: "too_many_attempts",
    });
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    await expect(api.repeatOffer(MOCK_USED_CODE)).resolves.toBeTruthy();
  });
});

describe("errorText", () => {
  it("prefers the dialog's words for a code, then for a kind, then the usual ones", () => {
    const own = { payment_offline: "A", conflict: "B" };
    expect(errorText(new ApiError("network", undefined, "payment_offline"), own)).toBe("A");
    expect(errorText(new ApiError("conflict", undefined, "no_open_shift"), own)).toBe("B");
    expect(errorText(new ApiError("network"), own)).toBe(copy.errorRetry);
    expect(errorText(new TypeError("x"), own)).toBe(copy.errorRetry);
  });
});
