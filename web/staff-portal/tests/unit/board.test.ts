// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddonOrder, ChecklistsToday, StaffApi, StreamHandlers } from "../../src/api/types.ts";
import { createBoard } from "../../src/state/board.svelte.ts";

const statusPayload = {
  queue: null,
  paymentOnline: true,
  serverTime: "2025-06-01T12:00:00+07:00",
  shop: { code: "DL01", name: "Test" },
};

const checklistsToday: ChecklistsToday = {
  day: "2025-06-01",
  opensAt: "2025-06-01T09:00:00+07:00",
  closingDueAt: "2025-06-01T20:45:00+07:00",
  closesAt: "2025-06-01T21:00:00+07:00",
  opening: { finishedAt: null, finishedBy: null },
  closing: { finishedAt: null, finishedBy: null },
};

let stream: StreamHandlers | undefined;
let statusCalls = 0;

const mockApi: StaffApi = {
  mock: true,
  getStatus: async () => {
    statusCalls += 1;
    return statusPayload;
  },
  getCatalog: async () => ({ repeatPercentOff: 0, packages: [] }),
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
  reopenTicket: async () => {
    throw new Error("unused");
  },
  repeatOffer: async () => {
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
  showAddonQr: async () => {
    throw new Error("unused");
  },
  cancelAddon: async () => {
    throw new Error("unused");
  },
  listUnmatchedPayments: async () => [],
  resolvePayment: async () => {
    throw new Error("unused");
  },
  getChecklists: async () => checklistsToday,
  getChecklist: async () => {
    throw new Error("unused");
  },
  tickChecklistItem: async () => {
    throw new Error("unused");
  },
  skipChecklistItem: async () => {
    throw new Error("unused");
  },
  finishChecklist: async () => {
    throw new Error("unused");
  },
  restartChecklist: async () => {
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

  it("stays on the loading screen until the first load works, and tries again by itself", async () => {
    vi.useFakeTimers();
    try {
      vi.spyOn(mockApi, "getShift")
        .mockRejectedValueOnce(new Error("429"))
        .mockRejectedValueOnce(new Error("429"));
      const board = createBoard();
      stop = board.start();
      await vi.advanceTimersByTimeAsync(0);
      // An empty board here would offer "open shift" while a shift is already open.
      expect([board.loading, board.loadFailed]).toEqual([true, true]);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(board.loading).toBe(true);
      await vi.advanceTimersByTimeAsync(2_000);
      expect(board.loading).toBe(false);
      expect(stream).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reloads again after a failed reload even though the live channel is up", async () => {
    vi.useFakeTimers();
    try {
      const board = createBoard();
      stop = board.start();
      await vi.advanceTimersByTimeAsync(0);
      vi.spyOn(mockApi, "listOrders").mockRejectedValueOnce(new Error("429"));
      stream!.onConnect?.();
      await vi.advanceTimersByTimeAsync(0);
      expect(board.connected).toBe(false);
      const before = statusCalls;
      await vi.advanceTimersByTimeAsync(5_000);
      expect([board.connected, statusCalls]).toEqual([true, before + 1]);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(statusCalls).toBe(before + 1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("hears when a checklist is done, and asks again so that a new day shows up by itself", async () => {
    vi.useFakeTimers();
    try {
      const board = createBoard();
      stop = board.start();
      await vi.advanceTimersByTimeAsync(0);
      stream!.onConnect?.();
      await vi.advanceTimersByTimeAsync(0);
      const opening = { finishedAt: "2025-06-01T08:50:00+07:00", finishedBy: "Lan" };
      stream!.onChecklists?.({ ...checklistsToday, opening });
      expect(board.checklists?.opening.finishedBy).toBe("Lan");

      vi.spyOn(mockApi, "getChecklists").mockResolvedValueOnce({ ...checklistsToday, day: "2025-06-02" });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(board.checklists).toMatchObject({ day: "2025-06-02", opening: { finishedAt: null } });
    } finally {
      vi.useRealTimers();
    }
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