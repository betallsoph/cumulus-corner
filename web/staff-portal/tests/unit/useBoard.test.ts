// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StaffApi, StreamHandlers } from "../../src/api/types.ts";
import { useBoard } from "../../src/state/useBoard.ts";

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

function Mount() {
  useBoard();
  return null;
}

describe("useBoard live reconnect", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    statusCalls = 0;
    stream = undefined;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("calls refreshAll once when the live channel reconnects after a drop", async () => {
    await act(async () => {
      root.render(createElement(Mount));
    });
    await vi.waitFor(() => expect(stream).toBeDefined());
    await vi.waitFor(() => expect(statusCalls).toBe(1));

    act(() => {
      stream!.onConnect?.();
    });
    expect(statusCalls).toBe(1);

    act(() => {
      stream!.onDisconnect?.();
      stream!.onConnect?.();
    });
    await vi.waitFor(() => expect(statusCalls).toBe(2));
  });
});