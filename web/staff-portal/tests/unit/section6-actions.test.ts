import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockStaffApi } from "../../src/api/mock/staff-mock.ts";

const NOTE = "ghi chú kiểm thử";

function rushApi() {
  return createMockStaffApi({ scenario: "rush", attachWindowMock: false });
}

describe("plan section 6 — each action moves the order", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("Đã thu (confirmCash): awaiting_cash → paid, ticket, handover, leaves needs-action", async () => {
    const api = rushApi();
    await api.openShift({ staffName: "Test", openingAmountVnd: 500_000 });
    const cash = (await api.listOrders()).find((o) => o.status === "awaiting_cash");
    expect(cash?.needsAction).toBe(true);

    const res = await api.confirmCash(cash!.id);
    expect(res.order.status).toBe("paid");
    expect(res.order.ticket?.queueNumber).toMatch(/^A\d+/);
    expect(res.order.needsAction).toBe(false);
    expect(res.handover.pin).toMatch(/^\d{6}$/);
    expect(res.handover.queueNumber).toBe(res.order.ticket!.queueNumber);
    expect(res.order.history.some((h) => h.action === "cash_confirmed")).toBe(true);
    expect(res.order.history.some((h) => h.action === "ticket_issued")).toBe(true);

    const loaded = await api.getOrder(cash!.id);
    expect(loaded.status).toBe("paid");
    expect(loaded.needsAction).toBe(false);
  });

  it("Cấp vé (issueTicket): paid_late without ticket → ticket, handover, note in history", async () => {
    const api = rushApi();
    const late = (await api.listOrders()).find(
      (o) => o.status === "paid_late" && !o.ticket,
    );
    expect(late?.needsAction).toBe(true);

    const res = await api.issueTicket(late!.id, { note: NOTE });
    expect(res.order.status).toBe("paid_late");
    expect(res.order.ticket).toBeTruthy();
    expect(res.order.needsAction).toBe(false);
    expect(res.handover.pin).toMatch(/^\d{6}$/);
    expect(
      res.order.history.some((h) => h.action === "ticket_issued" && h.note === NOTE),
    ).toBe(true);
  });

  it("Cấp vé (issueTicket): wrong_amount without ticket → ticket, handover", async () => {
    const api = rushApi();
    const wrong = (await api.listOrders()).find(
      (o) => o.status === "wrong_amount" && !o.ticket,
    );
    expect(wrong?.needsAction).toBe(true);

    const res = await api.issueTicket(wrong!.id, { note: NOTE });
    expect(res.order.status).toBe("wrong_amount");
    expect(res.order.ticket).toBeTruthy();
    expect(res.order.needsAction).toBe(true);
    expect(res.handover.queueNumber).toBeTruthy();

    const handled = await api.resolve(res.order.id, { note: "đã xử lý sai số tiền" });
    expect(handled.status).toBe("wrong_amount");
    expect(handled.needsAction).toBe(false);
  });

  it("Đã xử lý (resolve): duplicate stays duplicate, needs-action cleared, note recorded", async () => {
    const api = rushApi();
    const dup = (await api.listOrders()).find(
      (o) => o.status === "duplicate" && o.needsAction,
    );
    expect(dup?.ticket).toBeTruthy();

    const next = await api.resolve(dup!.id, { note: NOTE });
    expect(next.status).toBe("duplicate");
    expect(next.needsAction).toBe(false);
    expect(next.history.some((h) => h.action === "resolved" && h.note === NOTE)).toBe(
      true,
    );
  });

  it("Hủy (cancel): paid_late without ticket → cancelled", async () => {
    const api = rushApi();
    const late = (await api.listOrders()).find(
      (o) => o.status === "paid_late" && !o.ticket,
    );

    const next = await api.cancel(late!.id, { note: NOTE });
    expect(next.status).toBe("cancelled");
    expect(next.needsAction).toBe(false);
    expect(next.history.some((h) => h.action === "cancelled" && h.note === NOTE)).toBe(
      true,
    );
  });

  it("Hiện mã PIN (revealPin): ticketed paid order returns handover and logs pin_revealed", async () => {
    const api = createMockStaffApi({ scenario: "zalo-fail", attachWindowMock: false });
    const paid = (await api.listOrders()).find((o) => o.code === "D417");
    expect(paid?.ticket).toBeTruthy();

    const handover = await api.revealPin(paid!.id);
    expect(handover.pin).toMatch(/^\d{6}$/);
    expect(handover.queueNumber).toBe(paid!.ticket!.queueNumber);

    const loaded = await api.getOrder(paid!.id);
    expect(loaded.history.some((h) => h.action === "pin_revealed")).toBe(true);
  });

  it("Mở lại mã vé (reopenTicket): a used ticket gets a new code, under the name on the shift", async () => {
    const api = createMockStaffApi({ scenario: "demo", attachWindowMock: false });
    const used = (await api.listOrders()).find((o) => o.ticket?.usedAt)!;
    await expect(api.reopenTicket(used.id, { note: NOTE })).rejects.toMatchObject({ code: "no_open_shift" });
    await api.openShift({ staffName: "Lan", openingAmountVnd: 500_000 });

    const { order, handover } = await api.reopenTicket(used.id, { note: NOTE });
    expect(handover.pin).toMatch(/^\d{6}$/);
    expect(handover.queueNumber).toBe(used.ticket!.queueNumber);
    expect([order.ticket!.usedAt, order.ticket!.usedByBooth]).toEqual([null, null]);
    expect(order.history.at(-1)).toMatchObject({ action: "ticket_reopened", note: NOTE, by: "Lan" });
    await expect(api.reopenTicket(used.id, { note: NOTE })).rejects.toMatchObject({ kind: "conflict" });
  });

  it("Tạo vé tay (createManualTicket): manual source, cash, paid, ticket", async () => {
    const api = createMockStaffApi({ scenario: "quiet", attachWindowMock: false });
    await api.openShift({ staffName: "Test", openingAmountVnd: 500_000 });
    const catalog = await api.getCatalog();
    const pkg = catalog.packages[0]!;

    const res = await api.createManualTicket({
      packageId: pkg.id,
      people: 3,
      note: "khách quầy",
    });
    expect(res.order.source).toBe("manual");
    expect(res.order.method).toBe("cash");
    expect(res.order.status).toBe("paid");
    expect(res.order.amountVnd).toBe(pkg.priceVnd);
    expect(res.order.ticket).toBeTruthy();
    expect(res.handover?.pin).toMatch(/^\d{6}$/);
    expect(res.order.history.some((h) => h.action === "created" && h.note === "khách quầy")).toBe(
      true,
    );
  });

  it("Đưa iPad về màn chờ (resetDevice): resetPending until iPad is back online", async () => {
    vi.useFakeTimers();
    let ms = 0;
    const tick = async (by: number) => {
      ms += by;
      await vi.advanceTimersByTimeAsync(by);
    };
    const api = createMockStaffApi({
      scenario: "ipad-offline",
      now: () => ms,
      attachWindowMock: false,
    });

    await tick(16_000);
    await api.resetDevice("door-1");
    let devices = await api.listDevices();
    let door = devices.find((d) => d.id === "door-1");
    expect(door?.resetPending).toBe(true);
    expect(door?.online).toBe(false);

    await tick(22_000);
    devices = await api.listDevices();
    door = devices.find((d) => d.id === "door-1");
    expect(door?.resetPending).toBe(true);
    expect(door?.online).toBe(false);

    await tick(20_000);
    devices = await api.listDevices();
    door = devices.find((d) => d.id === "door-1");
    expect(door?.online).toBe(true);
    await tick(3_000);
    devices = await api.listDevices();
    door = devices.find((d) => d.id === "door-1");
    expect(door?.resetPending).toBe(false);
    expect(door?.screen).toBe("idle");
    expect(door?.orderCode).toBeNull();
  });

  it("Đưa iPad về màn chờ (resetDevice): resetPending then idle when already online", async () => {
    vi.useFakeTimers();
    let ms = 0;
    const api = createMockStaffApi({
      scenario: "demo",
      now: () => ms,
      attachWindowMock: false,
    });

    await api.resetDevice("door-1");
    let devices = await api.listDevices();
    let door = devices.find((d) => d.id === "door-1");
    expect(door?.resetPending).toBe(true);

    ms = 2_000;
    await vi.runAllTimersAsync();

    devices = await api.listDevices();
    door = devices.find((d) => d.id === "door-1");
    expect(door?.resetPending).toBe(false);
    expect(door?.screen).toBe("idle");
    expect(door?.orderCode).toBeNull();
  });
});