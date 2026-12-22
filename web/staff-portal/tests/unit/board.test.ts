// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddonOrder, StaffApi, StreamHandlers } from "../../src/api/types.ts";
import { createBoard } from "../../src/state/board.svelte.ts";

const statusPayload = {
  queue: null,
  paymentOnline: true,
  serverTime: "2025-06-01T12:00:00+07:00",
  shop: { code: "DL01", name: "Test" },
};

let stream: StreamHandlers | undefined;
let statusCalls = 0;

const mockApi: StaffApi = {
  mock: true,
  getStatus: async () => {
    statusCalls += 1;
    return statusPayload;
  },
  getCatalog: async () => ({ packages: [] }),
  listOrders: async () => [],
  getOrder: async () => {
    throw new Error("unused");
  },
  confirmCash: async () => {
    throw new Error("unused");
  },
  issueTicket: async () => {
    throw new Error("unused");
  },
  resolve: async () => {
    throw new Error("unused");
  },
  cancel: async () => {
    throw new Error("unused");
  },
  revealPin: async () => {
    throw new Error("unused");
  },
  createManualTicket: async () => {
    throw new Error("unused");
  },
  listDevices: async () => [],
  resetDevice: async () => {},
  getShift: async () => ({
    shift: null,
    lastClosed: null,
    entries: [],
    cashCollectedVnd: 0,
  }),
  openShift: async () => {
    throw new Error("unused");
  },
  closeShift: async () => {
    throw new Error("unused");
  },
  listShifts: async () => [],
  listAlerts: async () => [],
  listAddons: async () => [],
  confirmAddonCash: async () => {
    throw new Error("unused");
  },
  cancelAddon: async () => {
    throw new Error("unused");
  },
  listUnmatchedPayments: async () => [],
  resolvePayment: async () => {
    throw new Error("unused");
  },
  subscribe: (handlers) => {
    stream = handlers;
    return () => {
      stream = undefined;
    };
  },
};

vi.mock("../../src/api/index.ts", () => ({
  loadStaffApi: async () => mockApi,
  staffApiBase: () => "",
  ApiError: class ApiError extends Error {
    kind = "network";
  },
}));

describe("board live reconnect", () => {
  let stop: (() => void) | undefined;

  beforeEach(() => {
    statusCalls = 0;
    stream = undefined;
  });

  afterEach(() => {
    stop?.();
    stop = undefined;
  });

  it("calls refreshAll when the live channel connects, including the first connect", async () => {
    const board = createBoard();
    stop = board.start();
    await vi.waitFor(() => expect(stream).toBeDefined());
    await vi.waitFor(() => expect(statusCalls).toBe(1));

    stream!.onConnect?.();
    await vi.waitFor(() => expect(statusCalls).toBe(2));

    stream!.onDisconnect?.();
    stream!.onConnect?.();
    await vi.waitFor(() => expect(statusCalls).toBe(3));
    expect(board.connected).toBe(true);
  });

  it("merges add-on events from the live channel into board state", async () => {
    const board = createBoard();
    stop = board.start();
    await vi.waitFor(() => expect(stream).toBeDefined());
    const addon = {
      id: "addon-1",
      boothNumber: 1,
      items: [{ id: "extra_print" as const, quantity: 1, amountVnd: 15_000 }],
      totalVnd: 15_000,
      paymentMethod: "cash" as const,
      status: "awaiting_cash" as const,
      cancelReason: null,
      printState: "none" as const,
      digitalUnlocked: false,
      createdAt: "2025-06-01T10:00:00+07:00",
      paidAt: null,
    };
    stream!.onAddon?.(addon);
    expect(board.addons).toEqual([addon]);
  });

  it("keeps an event that arrives while a reload is still on its way", async () => {
    const board = createBoard();
    stop = board.start();
    await vi.waitFor(() => expect(stream).toBeDefined());
    await vi.waitFor(() => expect(board.loading).toBe(false));

    // The list was read before the booth ordered, and reaches the board after the event.
    let answer!: (orders: AddonOrder[]) => void;
    vi.spyOn(mockApi, "listAddons").mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const reload = board.refreshAll();
    const addon = { id: "addon-9", status: "awaiting_cash" } as AddonOrder;
    stream!.onAddon?.(addon);
    answer([]);
    await reload;
    expect(board.addons).toEqual([addon]);
  });

  it("keeps one entry per unmatched payment and per locked booth", async () => {
    const board = createBoard();
    stop = board.start();
    await vi.waitFor(() => expect(stream).toBeDefined());
    const payment = {
      id: "trf-1",
      provider: "fake",
      ref: "FT1",
      amountVnd: 39_000,
      note: "",
      at: "2025-06-01T10:00:00+07:00",
      reason: "no_order" as const,
      suggestedCode: null,
      resolvedAt: null,
      resolveNote: null,
      resolvedCode: null,
    };
    const done = { ...payment, resolvedAt: "2025-06-01T10:05:00+07:00", resolveNote: "ok" };
    stream!.onUnmatchedPayment?.(payment);
    stream!.onUnmatchedPayment?.(done);
    expect(board.unmatchedPayments).toEqual([done]);

    stream!.onBoothLock?.({ boothNumber: 1, lockedUntil: "2025-06-01T10:05:00+07:00" });
    const later = { boothNumber: 1, lockedUntil: "2025-06-01T10:20:00+07:00" };
    stream!.onBoothLock?.(later);
    expect(board.boothLocks).toEqual([later]);
  });
});